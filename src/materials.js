import { slots } from './instances.js'
import { tracery } from './ornament.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { v, clamp } from './geometry.js'
import { maps, surfaceURL } from './surfaces.js'
// Three's soft PCF weights along each axis are [1-f, 1, 1, f]. Group
// adjacent pairs so four bilinear depth comparisons cover all 16 texels.
// Keep the same kernel, bias and map size. The soft filter, like Three's
// original, ignores the shadow radius argument.
const sunlight = `
uniform highp sampler2DShadow sunDepth;
float sunVisibility(vec2 size, float intensity, float bias, float radius, vec4 projected) {
  vec3 p=projected.xyz/projected.w;
  p.z+=bias;
  if(p.z>1. || any(lessThan(p.xy,vec2(0.))) || any(greaterThan(p.xy,vec2(1.)))) return 1.;
  vec2 f=fract(p.xy*size+.5);
  vec2 a=2.-f, b=1.+f;
  vec2 lo=p.xy+(-f-1.+1./a)/size;
  vec2 hi=p.xy+(1.-f+f/b)/size;
  vec2 rows=vec2(
    a.x*texture(sunDepth,vec3(lo,p.z))+b.x*texture(sunDepth,vec3(hi.x,lo.y,p.z)),
    a.x*texture(sunDepth,vec3(lo.x,hi.y,p.z))+b.x*texture(sunDepth,vec3(hi,p.z))
  );
  return mix(1.,dot(rows,vec2(a.y,b.y))/9.,intensity);
}
`
// Bound concurrent image decodes and GPU uploads on handhelds.
async function pool(keys, task) {
  const pending = [...keys]
  async function run() {
    while (pending.length) await task(pending.shift())
  }
  await Promise.all([run(), run()])
}
export async function resources(renderer, report, first) {
  // All point lights in this scene have a finite radius. Skip the BRDF outside it.
  const lightPass = T.ShaderChunk.lights_fragment_begin
    .replace('getShadow( directionalShadowMap[ i ],', 'sunVisibility(')
    .replace(
      'getPointLightInfo( pointLight, geometryPosition, directLight );',
      `{
        vec3 toLamp=pointLight.position-geometryPosition;
        if (dot(toLamp,toLamp)<pointLight.distance*pointLight.distance && any(greaterThan(pointLight.color,vec3(0.)))) {
          getPointLightInfo(pointLight, geometryPosition, directLight);`,
    )
    .replace('material, reflectedLight );', 'material, reflectedLight ); } }')
  // Standard surfaces receive no direct light on the unlit side. Portraits
  // wrap sunlight around skin and hair, so keep their own lighting model.
  const solidLightPass = lightPass
    .replace('if (dot(toLamp,toLamp)', 'if (dot(toLamp,geometryNormal)>0. && dot(toLamp,toLamp)')
    .replace(
      /(getDirectionalLightInfo\( directionalLight, directLight \);)([\s\S]*?)(RE_Direct\([^;]+;)/,
      '$1\nif (dot(geometryNormal,directLight.direction)>0.) { $2 if (any(greaterThan(directLight.color, vec3(0.)))) $3 }',
    )
  if (!lightPass.includes('sunVisibility(') || solidLightPass === lightPass)
    throw Error('Three.js directional lighting has changed')
  const loader = new T.TextureLoader(),
    tex = {},
    mat = {}
  let count = 0
  async function get(url, k, image) {
    const t = image ? new T.Texture(image) : await loader.loadAsync(surfaceURL(url))
    if (image) t.needsUpdate = true
    t.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy())
    if (!k.endsWith('N') && !k.endsWith('D') && k !== 'weave' && k !== 'grain')
      t.colorSpace = T.SRGBColorSpace
    t.wrapS = t.wrapT = T.RepeatWrapping
    return t
  }
  await Promise.all(
    Object.entries(maps).map(async ([k, url]) => {
      tex[k] = await get(url, k, first?.images[k])
      report(++count / Object.keys(maps).length)
    }),
  )
  tex.jali = tracery()
  const ambient = document.createElement('canvas')
  ambient.width = ambient.height = 1536
  const ctx = ambient.getContext('2d')
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, 1536, 1536)
  const ao = new T.CanvasTexture(ambient)
  ao.flipY = false
  function shade(x, z, w, d, a = 0.4, blur = 0.4) {
    ctx.fillStyle = ctx.shadowColor = 'rgba(0,0,0,' + a + ')'
    ctx.shadowBlur = blur * 12
    ctx.shadowOffsetX = 2000
    ctx.fillRect(-2000 + (x + 64 - w * 0.5) * 12, (z + 60 - d * 0.5) * 12, w * 12, d * 12)
  }
  function bounced(m) {
    const prev = m.onBeforeCompile,
      id = m.customProgramCacheKey()
    m.customProgramCacheKey = () => id + '-bounced'
    m.onBeforeCompile = function (s, r) {
      prev.call(this, s, r)
      s.uniforms.sunDepth = { value: tex.sunDepth }
      s.uniforms.floorOcclusion = { value: ao }
      s.uniforms.glareDir = tex.airLight.sun
      s.uniforms.glareColor = tex.airLight.tint
      s.fragmentShader = s.fragmentShader.replace(
        '#include <lights_fragment_begin>',
        m.defines.THIN_SHEET ? lightPass : solidLightPass,
      )
      s.vertexShader =
        'varying vec3 room;\n' +
        // Stone batches use a single identity transform for every range.
        // Their vertices are already in the local frame of the building.
        s.vertexShader
          .replace(
            '#include <batching_vertex>',
            '#ifdef USE_BATCHING\nmat4 batchingMatrix=mat4(1.);\n#endif',
          )
          .replace(
            '#include <project_vertex>',
            `
     vec4 finalPos=vec4(transformed,1.);
     #ifdef USE_INSTANCING
       finalPos=instanceMatrix*finalPos;
     #endif
     room=(modelMatrix*finalPos).xyz;
     #include <project_vertex>`,
          )
      s.fragmentShader =
        sunlight +
        'uniform sampler2D floorOcclusion; uniform vec3 glareDir,glareColor; varying vec3 room;\n' +
        s.fragmentShader.replace(
          '#include <aomap_fragment>',
          `
     #include <aomap_fragment>
     float roomShade=texture2D(floorOcclusion,(room.xz+vec2(64.,60.))/128.).r;
     float shade=mix(.12+.88*roomShade,1.,smoothstep(.15,6.,room.y));
     reflectedLight.indirectDiffuse*=vec3(shade,shade*.98,shade*.94);
     reflectedLight.directDiffuse*=.71+.29*shade;
     // More dust is visible in the light towards a low sun, especially across water.
     if(glareDir.y<.56) {
       vec3 r=room-cameraPosition;
       float shine=max(0.,dot(normalize(r),glareDir));
       shine*=shine; shine*=shine; shine*=shine; shine*=shine;
       float range=smoothstep(5.,55.,length(r));
       reflectedLight.indirectDiffuse+=glareColor*range*shine*vec3(.174,.19,.18)*(1.-smoothstep(.23,.56,glareDir.y));
     }
   `,
        )
    }
    return m
  }
  // Sandstone scans carry occlusion, microsurface roughness and height together.
  function stone(m, key) {
    m.customProgramCacheKey = () => 'stone-' + key
    m.onBeforeCompile = (s) => {
      s.uniforms.relief = { value: tex[key + 'D'] }
      s.uniforms.toolmarks = { value: tex.grain }
      s.fragmentShader =
        'uniform sampler2D relief,toolmarks;\n' +
        s.fragmentShader
          .replace(
            '#include <map_fragment>',
            `
        #include <map_fragment>
        vec3 strata=texture2D(relief,vMapUv).rgb;
        float sheltered=1.-strata.r;
        // The second scale is cut from a joint-free patch of the same stone.
        // Mip filtering and a distance fade keep it still in motion.
        float nearStone=1.-smoothstep(1.8,8.,length(vViewPosition));
        vec2 grainUV=vMapUv*11.37;
        vec2 gx=dFdx(grainUV), gy=dFdy(grainUV);
        vec3 grit=vec3(0.);
        if(nearStone>0.) grit=(textureGrad(toolmarks,grainUV,gx,gy).rgb-.502)*nearStone;
        float pores=1.+clamp(grit.b*1.75,-.35,.28);
        float warmth=.5+.5*sin(dot(room,vec3(.72,.57,-.42))+.75*sin(room.z*.95));
        vec3 minerals=mix(vec3(.94,.87,.83),vec3(1.06,1.095,1.12),warmth);
        diffuseColor.rgb*=pores*minerals*(1.-.71*sheltered)*mix(vec3(.83,.80,.76),vec3(1.13,1.14,1.14),strata.b);
        `,
          )
          .replace(
            '#include <normal_fragment_maps>',
            T.ShaderChunk.normal_fragment_maps.replace(
              'mapN.xy *= normalScale;',
              'mapN.xy = mapN.xy * normalScale + grit.rg * .74;',
            ),
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(.16+.73*strata.g+.16*sheltered-.27*grit.b,.32,.96);`,
          )
    }
    return m
  }
  for (const key of [
    'slab',
    'wall',
    'pave',
    'plaster',
    'wood',
    'carve',
    'plain',
    'gold',
    'linen',
    'print',
    'carpet',
    'babur',
    'audience',
    'debate',
    'building',
    'horse',
    'indigo',
    'birds',
    'vine',
    'madder',
    'palmette',
    'medallion',
    'folios',
    'govardhan',
    'rupee',
    'tree',
    'jali',
  ]) {
    const opts = { vertexColors: true, roughness: 0.84, side: T.DoubleSide }
    if (tex[key]) opts.map = tex[key]
    if (tex[key + 'N']) {
      opts.normalMap = tex[key + 'N']
      opts.normalScale = new T.Vector2().setScalar(
        { carve: 1.32, pave: 1.08, slab: 0.94, wall: 0.96, wood: 0.74, plaster: 0.58, linen: 0.67 }[
          key
        ],
      )
    }
    if (
      ['indigo', 'birds', 'vine', 'madder', 'palmette', 'print', 'carpet', 'medallion'].includes(key)
    ) {
      // The pigment is at the scale of the pattern. The weave stays much finer.
      opts.normalMap = tex.linenN
      opts.normalScale = new T.Vector2(0.54, 0.54)
      opts.roughness = key === 'birds' || key === 'indigo' ? 0.57 : 0.79
    }
    if (key === 'rupee') {
      opts.metalness = 0.39
      opts.roughness = 0.41
      opts.envMap = tex.sky
    }
    if (key === 'jali') opts.alphaTest = 0.34
    if (key === 'tree') opts.alphaTest = 0.45
    if (key === 'gold') {
      opts.metalness = 0.61
      opts.roughness = 0.32
      opts.normalMap = tex.patinaN
      opts.envMap = tex.sky
    }
    const material = new T.MeshStandardMaterial(opts)
    if (key === 'gold') {
      material.customProgramCacheKey = () => 'beaten-metal'
      material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <map_fragment>',
            `
          #include <map_fragment>
          vec3 worked = texture2D(normalMap,vNormalMapUv*vec2(1.34,6.9)).rgb;
          float patina=clamp(worked.b-.304,-.31,.37);
          diffuseColor.rgb*=vec3(.98,.91,.83)+patina*1.74;
        `,
          )
          .replace(
            '#include <normal_fragment_maps>',
            `
          vec3 mapN=vec3((worked.rg-.502)*1.97,1.);
          normal=normalize(tbn*mapN);
        `,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `
          #include <roughnessmap_fragment>
          roughnessFactor=clamp(.32-patina*.57,.19,.56);
        `,
          )
      }
    }
    if (opts.normalMap === tex.linenN && key !== 'linen') {
      const scale =
        key === 'medallion' || key === 'carpet'
          ? 'vec2(10.,19.)'
          : key === 'vine'
            ? 'vec2(4.,.5)'
            : 'vec2(4.,5.)'
      material.customProgramCacheKey = () => 'loom-' + scale
      material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <normal_fragment_maps>',
          T.ShaderChunk.normal_fragment_maps.replace(
            'normalMap, vNormalMapUv',
            'normalMap, vNormalMapUv * ' + scale,
          ),
        )
      }
    }
    mat[key] = bounced(tex[key + 'D'] ? stone(material, key) : material)
    mat[key].shadowSide = T.DoubleSide
  }
  // Soft contact on the bench and in trays. The city-wide shadow map cannot
  // resolve individual coins or strings of pearls at a few millimetres.
  const contact = document.createElement('canvas')
  contact.width = contact.height = 64
  const brush = contact.getContext('2d'),
    falloff = brush.createRadialGradient(32, 32, 0, 32, 32, 32)
  falloff.addColorStop(0, 'rgba(15,6,3,.88)')
  falloff.addColorStop(0.42, 'rgba(21,8,4,.68)')
  falloff.addColorStop(0.73, 'rgba(25,10,4,.31)')
  falloff.addColorStop(1, 'rgba(30,13,5,0)')
  brush.fillStyle = falloff
  brush.fillRect(0, 0, 64, 64)
  mat.contact = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(contact),
    transparent: true,
    depthWrite: false,
    side: T.FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })
  tex.sky.mapping = T.EquirectangularReflectionMapping
  const manager = new T.LoadingManager()
  if (!navigator.connection?.saveData)
    manager.setURLModifier((url) =>
      url.replace(/\/props\/(brass|fruit|wicker|bowl)([012])\.webp$/, '/media/$1-$2.webp'),
    )
  const gltf = new GLTFLoader(manager)
  const propFrustum = new T.Frustum(),
    clip = new T.Matrix4(),
    probe = new T.Sphere()
  const propGroups = [],
    sample = v()
  function prepare(camera) {
    propFrustum.setFromProjectionMatrix(
      clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    const magnification = Math.min(14, 0.415 / Math.tan((camera.fov * Math.PI) / 360) ** 2)
    for (const { pair, transforms, group, reach } of propGroups) {
      pair[0].mesh.count = pair[1].mesh.count = 0
      for (const transform of transforms) {
        sample.setFromMatrixPosition(transform).applyMatrix4(group.matrixWorld)
        probe.center.copy(sample)
        probe.radius = 0.79
        const dist = sample.distanceToSquared(camera.position)
        const show = propFrustum.intersectsSphere(probe)
        if (!show && dist > 56) continue
        const obj = pair[show && dist < reach * magnification ? 0 : 1]
        obj.append(transform)
      }
      for (const obj of pair) obj.flush()
    }
  }
  async function details(items) {
    await pool(['brass', 'fruit', 'wicker', 'bowl'], async (key) => {
      const list = items.filter((t) => t[0] === key)
      if (!list.length) return
      try {
        const [{ scene }, lod] = await Promise.all([
          gltf.loadAsync('/props/' + key + '.gltf'),
          fetch('/props/' + key + '-lod.bin')
            .then((r) => (r.ok ? r.arrayBuffer() : null))
            .catch(() => null),
        ])
        scene.updateWorldMatrix(true, true)
        let part
        scene.traverse((o) => {
          if (o.isMesh) part = o
        })
        const geo = part.geometry.clone().applyMatrix4(part.matrixWorld)
        geo.computeBoundingBox()
        const center = geo.boundingBox.getCenter(v()),
          width = geo.boundingBox.getSize(v()).x
        geo.translate(-center.x, -geo.boundingBox.min.y, -center.z)
        const simple = new T.BufferGeometry()
        simple.attributes = geo.attributes
        simple.setIndex(lod ? new T.BufferAttribute(new Uint16Array(lod), 1) : geo.index)
        const groups = new Map()
        for (const [, parent, x, y, z, size, turn] of list) {
          if (!groups.has(parent)) groups.set(parent, [])
          const o = new T.Object3D()
          o.position.set(x, y, z)
          o.rotation.y = turn
          o.scale.setScalar(size / width)
          o.updateMatrix()
          groups.get(parent).push(o.matrix)
        }
        if (key === 'brass') part.material.envMap = tex.sky
        const material = bounced(part.material)
        for (const [group, transforms] of groups) {
          const pair = [geo, simple].map((mesh) => {
            const inst = new T.InstancedMesh(mesh, material, transforms.length)
            transforms.forEach((m, i) => inst.setMatrixAt(i, m))
            inst.name = key
            inst.castShadow = inst.receiveShadow = true
            inst.computeBoundingSphere()
            group.add(inst)
            return slots(inst, transforms)
          })
          propGroups.push({ group, transforms, pair, reach: key === 'fruit' ? 14 : 35 })
        }
      } catch (e) {
        console.warn('Object unavailable', key, e)
      }
    })
  }
  // Restore original maps before the optional high-resolution pass. Materials,
  // reflections, and the character shaders all retain the same texture objects.
  const refinements = first?.refinements || []
  // Resolve tactile materials before distant trees, sky and manuscript plates.
  const arrival = [
    'grain',
    'wood',
    'patinaN',
    'weave',
    'linen',
    'slab',
    'pave',
    'print',
    'carve',
    'carveN',
    'wall',
    'facePaint',
    'faceN',
    'slabN',
    'paveN',
    'wallN',
    'faces',
    'madder',
    'indigo',
    'tree',
    'sky',
    'vine',
    'palmette',
    'birds',
  ]
  const rank = (k) => arrival.indexOf(k) + 1 || 100
  refinements.sort((a, b) => rank(a) - rank(b))
  // Let the 8K stream start after the surfaces underfoot. Page illustrations
  // and distant scenery may still be loading on another connection.
  const foreground = new Set([
    'wood',
    'woodN',
    'patinaN',
    'linen',
    'linenN',
    'weave',
    'grain',
    'slab',
    'wall',
    'pave',
    'print',
    'carve',
    'faces',
  ])
  const upgraded = new Set()
  async function refine(near) {
    await pool(
      refinements.filter((k) => foreground.has(k) === near),
      async (key) => {
        try {
          if (upgraded.has(key)) return
          const original = await loader.loadAsync(surfaceURL(maps[key]))
          // A slower base map must never overwrite an already resident GPU map.
          if (upgraded.has(key)) return
          const target = tex[key]
          target.dispose()
          target.image = original.image
          target.needsUpdate = true
          renderer.initTexture(target)
          await new Promise((resolve) => setTimeout(resolve, 16))
        } catch (e) {
          console.warn('Keeping the opening texture', key, e)
        }
      },
    )
  }
  // Each gzip stream contains one texture, already flipped with a complete mip chain.
  // Validate each block span before handing it to WebGL.
  async function blocks(file, k) {
    const r = await fetch('/media/blocks/' + file + '.bin')
    if (!r.ok) throw Error('Could not stream ' + file)
    const bytes = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    const header = new DataView(bytes)
    const width = header.getUint16(0, true),
      height = header.getUint16(2, true),
      side = header.getUint8(4)
    if (!width || !height || ![6, 8].includes(side) || !!header.getUint8(5) !== k.endsWith('N'))
      throw Error('Invalid texture header')
    const mips = []
    let w = width,
      h = height,
      offset = 8
    for (;;) {
      const size = 16 * Math.ceil(w / side) * Math.ceil(h / side)
      mips.push({ width: w, height: h, data: new Uint8Array(bytes, offset, size) })
      offset += size
      if (w === 1 && h === 1) break
      w = Math.max(1, w >> 1)
      h = Math.max(1, h >> 1)
    }
    if (offset !== bytes.byteLength) throw Error('Invalid texture length')
    const format = side === 8 ? T.RGBA_ASTC_8x8_Format : T.RGBA_ASTC_6x6_Format
    const t = new T.CompressedTexture(mips, width, height, format)
    t.colorSpace = tex[k].colorSpace
    t.anisotropy = tex[k].anisotropy
    t.wrapS = t.wrapT = T.RepeatWrapping
    return t
  }
  async function high(lightweight) {
    if (navigator.connection?.saveData) return
    const limit = renderer.capabilities.maxTextureSize
    const mobile = document.documentElement.classList.contains('handheld')
    const astc =
      !lightweight &&
      limit >= 8192 &&
      typeof DecompressionStream !== 'undefined' &&
      renderer.extensions.has('WEBGL_compressed_texture_astc')
    // Only the player's Compact textures choice changes the asset set.
    // Devices without ASTC use the original image files, one at a time.
    const compact = lightweight
    const queue = compact
      ? [
          ['linen', 'muslin-lite'],
          ['wood', 'timber-lite'],
          ['slab', 'slab'],
          ['wall', 'wall'],
        ]
      : [
          ['paveD', 'pave-depth'],
          ['slabD', 'slab-depth'],
          ['wallD', 'wall-depth'],
          ['linen', 'muslin'],
          ['linenN', 'muslin-n'],
          ['wood', 'timber'],
          ['woodN', 'timber-n'],
          ['slab', limit >= 8192 ? 'slab-8' : 'slab'],
          ['slabN', limit >= 8192 ? 'slab-8-n' : 'slab-n'],
          ...(limit >= 8192
            ? [
                ['pave', 'pave'],
                ['paveN', 'pave-n'],
              ]
            : []),
          ['wall', limit >= 8192 ? 'wall-8' : 'wall'],
          ['wallN', limit >= 8192 ? 'wall-8-n' : 'wall-n'],
          ['plaster', 'stucco'],
          ['plasterN', 'stucco-n'],
          ...['carpet', 'babur', 'audience', 'building', 'debate'].map((k) => [k, k + '-study']),
        ]
    let complete = true
    async function load([key, file]) {
      const gpu = astc && !file.endsWith('depth') && !file.startsWith('stucco')
      return gpu
        ? blocks(file, key).catch((e) => {
            if (mobile || navigator.deviceMemory <= 4) throw e
            return get(file, key)
          })
        : get(file, key)
    }
    // Overlap a single request with the GPU cooldown. Keep constrained
    // devices serial and settle failures before the next iteration.
    let pending
    for (const [i, entry] of queue.entries()) {
      const [key] = entry
      try {
        const task = pending
        pending = null
        const t = task ? await task : await load(entry)
        if (t instanceof Error) throw t
        if (Math.max(t.image.width, t.image.height) > limit) continue
        // Keep object identity for the rigged clothes, awnings and map uniforms.
        const target = tex[key]
        target.dispose()
        upgraded.add(key)
        target.copy(t)
        target.isCompressedTexture = !!t.isCompressedTexture
        target.needsUpdate = true
        renderer.initTexture(target)
        if (astc && !mobile && !(navigator.deviceMemory <= 4) && queue[i + 1]) {
          pending = load(queue[i + 1]).catch((e) => (e instanceof Error ? e : new Error(String(e))))
        }
        await new Promise((resolve) => setTimeout(resolve, 55))
      } catch (e) {
        complete = false
        console.warn('Using base texture', key, e)
      }
    }
    if (complete) return compact ? 'Compact textures' : astc ? 'GPU textures' : 'Full textures'
  }
  return { tex, mat, shade, bounced, high, details, refine, prepare }
}
