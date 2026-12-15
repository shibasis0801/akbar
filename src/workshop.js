import { printShop } from './trades.js'
import * as T from 'three'
import { at, v, grid, sin, cos, PI, TAU, clamp, dice } from './geometry.js'
import { pulse } from './commission.js'
import { compose } from './folio.js'

export function workshop({ b, scene, start, block, clocks, world, prop }) {
  const brass = 0xe5b260,
    oak = 0xffdfac,
    r = dice(93)
  // A copper vat, pegs, damp cotton slung over a movable pole.
  const X = -2.15,
    Z = 43.81
  b.gold.cyl(X, 0.355, Z, 0.382, 0.489, 0.703, 0x99532e, 32)
  for (const h of [0.088, 0.53, 0.703]) {
    const hoop = new T.TorusGeometry(0.381 + h * 0.152, 0.019, 7, 34)
    b.gold.add(hoop, X, h, Z, 1, 1, 1, brass, [PI / 2, 0, 0])
  }
  // Rings from the wet cotton disturb the surface of the vat.
  const bathTime = { value: 0 },
    wetLine = { value: 1.14 }
  const bath = new T.Mesh(
    new T.CircleGeometry(0.462, 56).rotateX(-PI / 2),
    new T.MeshStandardMaterial({ color: 0x203780, roughness: 0.19, side: T.DoubleSide }),
  )
  bath.position.set(X, 0.714, Z)
  bath.receiveShadow = true
  bath.material.onBeforeCompile = (shader) => {
    shader.uniforms.bathTime = bathTime
    shader.vertexShader =
      'varying vec2 vatUV;\n' +
      shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvatUV=uv;')
    shader.fragmentShader =
      'uniform float bathTime; varying vec2 vatUV;\n' +
      shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
      vec2 p=vatUV-.5;
      float r=length(p);
      float wave=sin(r*108.-bathTime*4.6+sin(p.y*26.))*.046+cos(p.y*39.+p.x*46.+bathTime*1.8)*.02;
      normal=normalize(normal+(viewMatrix*vec4(p.x,0.,-p.y,0.)).xyz*wave/max(.04,r));
      diffuseColor.rgb*=.85+.35*smoothstep(.35,.46,r)+wave*2.;
    `,
      )
  }
  scene.add(bath)
  for (let i = 0; i < 32; i++) {
    const a = (TAU * i) / 32
    for (const y of [0.12, 0.48])
      b.gold.egg(
        X + (0.383 + y * 0.155) * cos(a),
        y,
        Z + (0.383 + y * 0.155) * sin(a),
        0.012,
        0.013,
        0.012,
        brass,
      )
    const R = 0.422 + 0.019 * sin(i * 24)
    b.plain.egg(X + R * cos(a), 0.715, Z + R * sin(a), 0.007, 0.002, 0.008, 0x6285b5, null, 6)
  }
  block(X, Z, 0.9, 0.92)
  for (const s of [-1, 1]) {
    b.wood.cyl(X, 1.076, Z + 0.58 * s, 0.047, 0.046, 2.15, oak, 10)
    b.gold.cyl(X, 2.167, Z + 0.58 * s, 0.061, 0.043, 0.103, brass, 10)
    block(X, Z + 0.58 * s, 0.101, 0.101)
  }
  b.wood.cyl(X, 2.054, Z, 0.037, 0.037, 1.34, oak, 9, [PI / 2, 0, 0])
  const cloth = at(scene, X, 0, Z),
    B = start(cloth)
  B.wood.cyl(0, 0, 0, 0.031, 0.031, 1.34, oak, 11, [PI / 2, 0, 0])
  const fabric = grid(36, 18, (u, t) => {
    const x = (u - 0.5) * 0.681
    return [
      0.039 * sin(31 * u + 3 * t) + 0.007 * sin(74 * u + 6 * t) + 0.054 * t,
      -0.74 * t + 0.022 * t * sin(u * 29),
      x,
      undefined,
      u * 2,
      t,
    ]
  })
  const cotton = new T.Mesh(
    fabric,
    new T.MeshStandardMaterial({
      side: T.DoubleSide,
      color: 0xffffff,
      normalMap: world.thread,
      normalScale: new T.Vector2(0.54, 0.54),
      roughness: 0.61,
      map: world.linen,
    }),
  )
  cotton.material.onBeforeCompile = (shader) => {
    shader.uniforms.wetLine = wetLine
    shader.fragmentShader =
      'uniform float wetLine;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
      #include <map_fragment>
      float u=vMapUv.x,t=vMapUv.y;
      float wet=smoothstep(-.045,.04,t-wetLine+.021*sin(u*31.)+.013*sin(u*53.));
      float edge=abs(u-1.);
      float resist=smoothstep(.86,.87,edge)*(1.-smoothstep(.9,.91,edge))+.82*smoothstep(.97,.98,edge);
      diffuseColor.rgb*=mix(vec3(.91,.853,.74),vec3(.053,.157,.59),wet*(1.-resist));
      diffuseColor.rgb*=1.-.22*smoothstep(.78,1.,t)*wet;
    `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor-=.25*wet;',
        )
  }
  cloth.add(cotton)
  cotton.castShadow = true
  cotton.receiveShadow = true
  for (const s of [-1, 1]) B.gold.cyl(0.014, -0.39, 0.351 * s, 0.006, 0.006, 0.75, brass, 6)
  const twine = at(scene, X, 2.04, Z),
    Tw = start(twine)
  for (const s of [-1, 1]) Tw.linen.cyl(0, -0.5, 0.424 * s, 0.011, 0.011, 1, 0xfed59a, 7)
  const drops = []
  for (let j = 0; j < 16; j++) drops.push({ x: 0.046 * r(), z: (r() - 0.5) * 0.675, t: r() })
  const rain = new T.InstancedMesh(
    new T.SphereGeometry(0.009, 5, 4),
    new T.MeshStandardMaterial({ color: 0x3160a3 }),
    drops.length,
  )
  rain.frustumCulled = false
  scene.add(rain)
  const M = new T.Object3D()
  // A repeat print is made in three passes on a strip of uncut cotton.
  const x = -3.88,
    z = 37.25
  printShop(b, x, z)
  b.linen.box(x, 0.859, z, 0.716, 0.103, 1.803, 0xffeac2)
  b.linen.box(x + 0.11, 0.839, z + 1.13, 0.54, 0.067, 0.37, 0x933122)
  b.wood.box(x + 0.11, 0.828, z + 1.13, 0.57, 0.047, 0.426, oak)
  const blockPress = at(scene, x, 0.94, z),
    P = start(blockPress),
    prints = []
  P.wood.box(0, 0.058, 0, 0.464, 0.092, 0.53, oak)
  P.wood.box(0, 0.181, 0, 0.118, 0.169, 0.322, oak)
  P.gold.box(0, 0.26, 0, 0.153, 0.026, 0.349, brass)
  P.plain.box(0, 0.008, 0, 0.458, 0.023, 0.534, 0x81391f)
  for (const s of [-1, 1]) {
    for (const d of [-1, 1]) P.gold.cyl(s * 0.187, 0.107, d * 0.214, 0.019, 0.012, 0.009, brass, 10)
    P.gold.box(s * 0.211, 0.053, 0, 0.012, 0.091, 0.534, brass)
    P.madder.face(
      v(0.233 * s, 0.021, 0.266),
      v(0.233 * s, 0.021, -0.266),
      v(0.233 * s, 0.098, -0.266),
      v(0.233 * s, 0.098, 0.266),
      0xffe1c2,
      [0, 0, 1, 0, 1, 0.25, 0, 0.25],
    )
  }
  for (let j = 0; j < 3; j++) {
    const g = at(scene, x, 0.913, z + (j - 1) * 0.551),
      G = start(g)
    G.print.face(
      v(0.23, 0, 0.27),
      v(0.23, 0, -0.27),
      v(-0.23, 0, -0.27),
      v(-0.23, 0, 0.27),
      0xffedd2,
      [0, 0, 1, 0, 1, 1, 0, 1],
    )
    prints.push(g)
  }
  // Mortar, irregular mineral chips and a small stone muller.
  const gx = 13.35,
    gz = 25.41
  b.linen.box(gx, 0.855, gz, 0.803, 0.009, 0.939, 0xa95829)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 2; i++)
      b.linen.box(gx, 0.861, gz + s * (0.415 - 0.027 * i), 0.801, 0.003, 0.012, 0xffdb91)
    for (let i = 0; i < 37; i++)
      b.linen.box(
        gx + i * 0.021 - 0.38,
        0.855,
        gz + s * 0.483,
        0.009,
        0.005,
        0.102 + 0.024 * r(),
        0xffdaa3,
      )
  }
  for (let j = 0; j < 38; j++) {
    const a = r() * TAU,
      R = 0.333 + 0.054 * r()
    b.gold.egg(gx + R * cos(a), 0.869, gz + R * sin(a), 0.008, 0.005, 0.007, 0xffcf3b, null, 5)
  }
  b.slab.cyl(gx, 0.912, gz, 0.291, 0.327, 0.099, 0x665f58, 36)
  b.slab.add(new T.TorusGeometry(0.302, 0.032, 9, 38), gx, 0.968, gz, 1, 1, 1, 0xa19789, [PI / 2, 0, 0])
  const chips = at(scene, gx, 0.962, gz),
    C = start(chips)
  for (let j = 0; j < 74; j++) {
    const a = r() * TAU,
      d = r() ** 0.64 * 0.242
    C.gold.egg(
      d * cos(a),
      r() * 0.021,
      d * sin(a),
      0.011 + r() * 0.015,
      0.026,
      0.017,
      0xffbd3f,
      [r(), r(), r()],
      6,
    )
  }
  const dust = at(scene, gx, 0.965, gz),
    powder = start(dust)
  for (let i = 0; i < 260; i++) {
    const a = i * 2.4,
      radius = 0.239 * Math.sqrt(i / 260)
    powder.gold.egg(
      radius * cos(a),
      0.002 * sin(38 * a),
      radius * sin(a),
      0.013,
      0.003,
      0.012,
      i % 5 ? 0xf6b935 : 0xffdb89,
      null,
      5,
    )
  }
  const tool = at(scene, gx, 0, gz),
    T1 = start(tool)
  T1.slab.egg(0, 0.047, 0, 0.094, 0.052, 0.097, 0xc7b49b, null, 24)
  T1.slab.cyl(0, 0.161, 0, 0.051, 0.063, 0.231, 0xa49984, 18)
  T1.slab.egg(0, 0.293, 0, 0.071, 0.073, 0.073, 0xcabdab, null, 19)
  // An empty, inset frame in the workshop receives the visitor’s actual signed page.
  const hx = 18.38,
    hz = 27.533
  b.wood.box(hx, 1.73, hz, 1.672, 2.139, 0.131, oak)
  for (const s of [-1, 1]) {
    b.gold.box(hx + s * 0.775, 1.732, hz - 0.081, 0.044, 2.051, 0.067, brass)
    b.gold.box(hx, 1.73 + s * 0.99, hz - 0.081, 1.562, 0.053, 0.067, brass)
  }
  b.linen.box(hx, 1.73, hz - 0.071, 1.51, 1.941, 0.012, 0xd6a871)
  const page = new T.Mesh(
    new T.PlaneGeometry(1.497, 1.905),
    new T.MeshBasicMaterial({ toneMapped: false }),
  )
  page.position.set(hx, 1.73, hz - 0.093)
  page.rotation.y = PI
  page.visible = false
  scene.add(page)
  let revision = 0
  world.unhang = () => {
    revision++
    world.exhibited = false
    page.visible = false
    page.material.map?.dispose()
    page.material.map = null
  }
  world.hang = async (art) => {
    const serial = ++revision
    const canvas = document.createElement('canvas')
    await compose(canvas, art, () => {})
    if (revision !== serial) return
    page.material.map?.dispose()
    const t = new T.CanvasTexture(canvas)
    t.colorSpace = T.SRGBColorSpace
    t.anisotropy = 8
    page.material.map = t
    page.material.needsUpdate = true
    page.visible = true
    return true
  }
  clocks.push((t, dt) => {
    const job = world.job,
      id = job?.id,
      a = job ? pulse(job, t).value : 0
    const depress = job ? Math.max(0, 1 - (t - job.hit) * 4) : 0
    const done = world.visits.includes('dye')
    const height = id === 'dye' ? 1.197 + 0.383 * a + 0.18 * depress : done ? 1.737 : 1.403
    cloth.position.y = height
    twine.scale.y = 2.052 - height
    cloth.rotation.z = 0.026 * sin(t * 2.6)
    bathTime.value = t
    const edge = done ? -0.1 : id === 'dye' ? 1.05 - 0.585 * job.count : 1.14
    wetLine.value += (edge - wetLine.value) * (dt ? 1 - Math.exp(-dt * 7) : 1)
    rain.visible = id === 'dye' && height > 1.464
    if (rain.visible) {
      drops.forEach(({ x, z, t: seed }, i) => {
        const q = (seed + t * 3.85) % 1
        M.position.set(X + x + 0.054, 0.712 + (height - 1.451) * (1 - q * q), Z + z)
        M.scale.set(0.6, 1.35 + q, 0.6)
        M.updateMatrix()
        rain.setMatrixAt(i, M.matrix)
      })
      rain.instanceMatrix.needsUpdate = true
    }
    const count = id === 'printer' ? job.count : world.print ? 3 : 0
    blockPress.position.set(
      x + (id === 'printer' ? 0.27 * a : -0.39),
      id === 'printer' ? 1.084 - 0.17 * depress : 0.832,
      z + (Math.min(2, count) - 1) * 0.551,
    )
    prints.forEach((obj, i) => (obj.visible = i < count))
    const grind = id === 'grind'
    tool.position.set(
      gx + (grind ? 0.106 * sin(t * 4.2) : 0.163),
      0.986 + (grind ? 0.12 * (1 - depress) : 0),
      gz + (grind ? 0.096 * cos(t * 4.2) : 0),
    )
    tool.rotation.x = grind ? 0.27 * sin(t * 4) : 0.41
    chips.scale.y = world.visits.includes('grind') ? 0.16 : grind ? 1 - 0.26 * job.count : 1
    dust.visible = chips.scale.y < 1
    dust.scale.setScalar(Math.min(1, (1 - chips.scale.y) * 1.33))
  })
}
