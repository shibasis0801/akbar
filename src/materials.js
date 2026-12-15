import { tracery } from './ornament.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { v, clamp } from './geometry.js'
import { maps, surfaceURL } from './surfaces.js'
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
    .replace(
      'getPointLightInfo( pointLight, geometryPosition, directLight );',
      'if (distance(pointLight.position,geometryPosition)<pointLight.distance) {getPointLightInfo(pointLight, geometryPosition, directLight);',
    )
    .replace('material, reflectedLight );', 'material, reflectedLight ); }')
  const loader = new T.TextureLoader(),
    tex = {},
    mat = {}
  let count = 0
  async function get(url, k, image) {
    const t = image ? new T.Texture(image) : await loader.loadAsync(surfaceURL(url))
    if (image) t.needsUpdate = true
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    if (!k.endsWith('N') && !k.endsWith('D') && k !== 'weave') t.colorSpace = T.SRGBColorSpace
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
      s.uniforms.floorOcclusion = { value: ao }
      s.uniforms.glareDir = tex.airLight.sun
      s.uniforms.glareColor = tex.airLight.tint
      s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', lightPass)
      s.vertexShader =
        'varying vec3 room;\n' +
        s.vertexShader.replace(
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
      s.fragmentShader =
        'uniform sampler2D relief;\n' +
        s.fragmentShader
          .replace(
            '#include <map_fragment>',
            `
        #include <map_fragment>
        vec3 strata=texture2D(relief,vMapUv).rgb;
        float sheltered=1.-strata.r;
        diffuseColor.rgb*=(1.-.53*sheltered)*mix(vec3(.89,.86,.84),vec3(1.08,1.09,1.1),strata.b);`,
          )
          .replace(
            '#include <roughnessmap_fragment>',
            `
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(.22+.69*strata.g+.09*sheltered,.4,.95);`,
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
    'tree',
    'jali',
  ]) {
    const opts = { vertexColors: true, roughness: 0.84, side: T.DoubleSide }
    if (tex[key]) opts.map = tex[key]
    if (tex[key + 'N']) {
      opts.normalMap = tex[key + 'N']
      opts.normalScale = new T.Vector2().setScalar(
        { carve: 1.16, pave: 0.87, slab: 0.72, wall: 0.72, wood: 0.74, plaster: 0.58, linen: 0.67 }[
          key
        ],
      )
    }
    if (key === 'jali') opts.alphaTest = 0.34
    if (key === 'tree') opts.alphaTest = 0.45
    if (key === 'gold') {
      opts.metalness = 0.47
      opts.roughness = 0.29
      opts.envMap = tex.sky
    }
    const material = new T.MeshStandardMaterial(opts)
    mat[key] = bounced(tex[key + 'D'] ? stone(material, key) : material)
    mat[key].shadowSide = T.DoubleSide
  }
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
      pair[0].count = pair[1].count = 0
      for (const transform of transforms) {
        sample.setFromMatrixPosition(transform).applyMatrix4(group.matrixWorld)
        probe.center.copy(sample)
        probe.radius = 0.79
        const dist = sample.distanceToSquared(camera.position)
        const show = propFrustum.intersectsSphere(probe)
        if (!show && dist > 56) continue
        const obj = pair[show && dist < reach * magnification ? 0 : 1]
        obj.setMatrixAt(obj.count++, transform)
      }
      for (const obj of pair) {
        obj.visible = !!obj.count
        if (obj.visible) obj.instanceMatrix.needsUpdate = true
      }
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
            return inst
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
  const arrival = new Set(['weave', 'wood', 'linen', 'tree', 'faces', 'sky'])
  refinements.sort((a, b) => Number(arrival.has(b)) - Number(arrival.has(a)))
  async function refine() {
    await pool(refinements, async (key) => {
      try {
        const original = await loader.loadAsync(surfaceURL(maps[key]))
        const target = tex[key]
        target.dispose()
        target.image = original.image
        target.needsUpdate = true
        renderer.initTexture(target)
        await new Promise((resolve) => setTimeout(resolve, 16))
      } catch (e) {
        console.warn('Keeping the opening texture', key, e)
      }
    })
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
  async function high(ready, lightweight) {
    if (navigator.connection?.saveData) return
    const limit = renderer.capabilities.maxTextureSize
    const mobile = document.documentElement.classList.contains('handheld')
    const astc =
      !lightweight &&
      limit >= 8192 &&
      typeof DecompressionStream !== 'undefined' &&
      renderer.extensions.has('WEBGL_compressed_texture_astc')
    const compact = lightweight || (!astc && (mobile || navigator.deviceMemory <= 4))
    const queue = compact
      ? [
          ['linen', 'muslin-lite'],
          ['wood', 'timber-lite'],
          ['slab', 'slab'],
          ['wall', 'wall'],
        ]
      : [
          ['linen', 'muslin'],
          ['linenN', 'muslin-n'],
          ['wood', 'timber'],
          ['woodN', 'timber-n'],
          ['paveD', 'pave-depth'],
          ['slabD', 'slab-depth'],
          ['wallD', 'wall-depth'],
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
    for (const [key, file] of queue) {
      try {
        const gpu = astc && !file.endsWith('depth') && !file.startsWith('stucco')
        const t = gpu
          ? await blocks(file, key).catch((e) => {
              if (mobile || navigator.deviceMemory <= 4) throw e
              return get(file, key)
            })
          : await get(file, key)
        if (Math.max(t.image.width, t.image.height) > limit) continue
        // Keep object identity for the rigged clothes, awnings and map uniforms.
        const target = tex[key]
        target.dispose()
        target.copy(t)
        target.isCompressedTexture = !!t.isCompressedTexture
        target.needsUpdate = true
        renderer.initTexture(target)
        await new Promise((resolve) => setTimeout(resolve, 55))
      } catch (e) {
        complete = false
        console.warn('Using base texture', key, e)
      }
    }
    if (complete) ready(compact ? 'Compact textures' : astc ? 'GPU textures' : 'Full textures')
  }
  return { tex, mat, shade, bounced, high, details, refine, prepare }
}
