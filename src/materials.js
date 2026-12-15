import { tracery } from './ornament.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { v, clamp } from './geometry.js'
const maps = {
  pave: 'pave_sm',
  paveN: 'pave-n_sm',
  wall: 'wall_sm',
  wallN: 'wall-n_sm',
  slab: 'slab_sm',
  slabN: 'slab-n_sm',
  carve: 'carving',
  carveN: 'relief',
  wood: 'wood',
  tree: 'tree',
  plaster: 'plaster',
  print: '/art/print.webp',
  carpet: '/art/carpet.webp',
  linen: 'linen',
  linenform: 'weave',
  weave: 'weave',
  sky: '/media/sky.jpg',
  faces: '/media/faces.jpg',
  babur: '/art/babur.webp',
  audience: '/art/audience.webp',
  debate: '/art/debate.webp',
  building: '/art/building.webp',
  horse: '/art/horse.webp',
}
export async function resources(renderer, report) {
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
  async function get(url, k) {
    const t = await loader.loadAsync(url[0] === '/' ? url : '/media/' + url + '.webp')
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    if (!k.endsWith('N') && !['weave', 'linenform'].includes(k)) t.colorSpace = T.SRGBColorSpace
    t.wrapS = t.wrapT = T.RepeatWrapping
    return t
  }
  await Promise.all(
    Object.entries(maps).map(async ([k, url]) => {
      tex[k] = await get(url, k)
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
        { carve: 1.16, pave: 0.75, slab: 0.46, wall: 0.59 }[key],
      )
    }
    if (key === 'jali') opts.alphaTest = 0.34
    if (key === 'tree') opts.alphaTest = 0.45
    if (key === 'gold') {
      opts.metalness = 0.47
      opts.roughness = 0.29
      opts.envMap = tex.sky
    }
    mat[key] = bounced(new T.MeshStandardMaterial(opts))
    mat[key].shadowSide = T.DoubleSide
  }
  tex.sky.mapping = T.EquirectangularReflectionMapping
  const gltf = new GLTFLoader()
  const propGroups = [],
    sample = v()
  function prepare(camera) {
    for (const { pair, transforms, group, reach } of propGroups) {
      pair[0].count = pair[1].count = 0
      for (const transform of transforms) {
        sample.setFromMatrixPosition(transform).applyMatrix4(group.matrixWorld)
        const obj = pair[sample.distanceToSquared(camera.position) < reach ? 0 : 1]
        obj.setMatrixAt(obj.count++, transform)
      }
      for (const obj of pair) {
        obj.visible = !!obj.count
        if (obj.visible) obj.instanceMatrix.needsUpdate = true
      }
    }
  }
  async function details(items) {
    for (const key of ['brass', 'fruit', 'wicker', 'bowl']) {
      const list = items.filter((t) => t[0] === key)
      if (!list.length) continue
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
          propGroups.push({ group, transforms, pair, reach: key === 'fruit' ? 21 : 58 })
        }
      } catch (e) {
        console.warn('Object unavailable', key, e)
      }
    }
  }
  async function high(ready) {
    const compact = renderer.capabilities.maxTextureSize < 8192 || navigator.connection?.saveData
    if (compact) return
    let complete = true
    for (const key of ['slab', 'pave', 'wall']) {
      for (const n of ['', 'N']) {
        try {
          const k = key + n,
            t = await get(maps[k].replace('_sm', ''), k),
            old = tex[k]
          mat[key][n ? 'normalMap' : 'map'] = tex[k] = t
          old.dispose()
          await new Promise((r) => setTimeout(r, 130))
        } catch (e) {
          complete = false
          console.warn('Using base texture', e)
        }
      }
    }
    if (complete) ready()
  }
  return { tex, mat, shade, bounced, high, details, prepare }
}
