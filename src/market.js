import { evening } from './evening.js'
import { balance } from './balance.js'
import * as T from 'three'
import { v, at, PI, TAU, col, sin, cos, dice, grid, clamp } from './geometry.js'

export function market({
  batch,
  items,
  shade,
  clocks,
  block,
  prop,
  panel,
  scene,
  start,
  mat,
  rug,
  world,
  movers,
}) {
  const b = batch(),
    wood = 0xc0905b,
    brass = 0xe8ab4d,
    red = 0xba3824,
    r = dice(2001)
  const dyes = [0xcb4c2d, 0xf2b33d, 0xffe6b1, 0x468290, 0x373963, 0xa12a24, 0xe58437, 0x306353]
  const cloths = []
  function tent(parent, x, y, z, w, d, dy, c, print, adjust = false) {
    const g = grid(36, 34, (u, t) => {
      const fall =
        -0.31 * sin(PI * u) -
        0.16 * sin(PI * t) +
        0.037 * sin(u * 41 + t) -
        0.017 * cos(t * 38 + u * 23)
      return [(u - 0.5) * w, fall + dy * t, (t - 0.5) * d, undefined, u * (print ? 4 : 2), t * 2]
    })
    const material = (print ? mat.print : mat.linen).clone()
    material.vertexColors = false
    material.color.set(c)
    material.side = T.DoubleSide
    material.shadowSide = T.DoubleSide
    const obj = new T.Mesh(g, material)
    obj.position.set(x, y, z)
    obj.castShadow = obj.receiveShadow = true
    parent.add(obj)
    const p = g.attributes.position,
      base = p.array.slice()
    cloths.push({ p, base, adjust })
    return obj
  }
  for (let side of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const x = side * 5.24,
        z = 32.55 + 4.75 * i,
        w = 4.12
      shade(x, z, 4.1, w, 0.39, 1)
      for (let e of [-1, 1])
        for (let j of [-1, 1]) {
          b.wood.cyl(x + 1.86 * e, 1.62, z + j * w * 0.48, 0.057, 0.042, 3.29 + j * 0.145, wood, 9)
          b.gold.egg(x + 1.86 * e, 3.31 + j * 0.064, z + j * w * 0.48, 0.075, 0.142, 0.075, brass)
          block(x + 1.86 * e, z + j * w * 0.48, 0.11, 0.11)
        }
      tent(
        scene,
        x,
        2.96,
        z,
        3.94,
        w,
        0.17,
        (i + (side > 0 ? 1 : 0)) % 3 === 0 ? 0xfff3df : dyes[(3 + i * 3 + side) % 8],
        (i + (side > 0 ? 1 : 0)) % 3 === 0,
      )
      b.wood.box(x, 3.03, z - w * 0.5, 3.88, 0.086, 0.08, wood)
      // Cord, fluted valance, individual tassels.
      for (let k = 0; k <= 20; k++) {
        let p = x + (k / 20 - 0.5) * 3.88,
          Y = 2.95 - 0.29 * sin((k / 20) * PI)
        b.linen.egg(p, Y - 0.02, z - w * 0.5, 0.117, 0.14, 0.025, dyes[(k % 2 ? 2 : 3 + i) % 8])
        b.gold.egg(p, Y - 0.17, z - w * 0.5, 0.024, 0.052, 0.024, brass)
      }
      const front = x - side * 1.36
      b.wood.box(front, 0.709, z, 1.23, 0.125, 3.63, wood)
      b.linen.box(front, 0.784, z, 1.256, 0.025, 3.66, dyes[i + 1])
      for (let d of [-1, 1])
        for (let j of [-1, 1])
          b.wood.box(front + d * 0.46, 0.34, z + j * 1.57, 0.109, 0.67, 0.109, wood)
      panel(front - side * 0.642, 0.489, z, 3.67, 0.62, 'print', (-side * PI) / 2)
      block(front, z, 1.28, 3.68)
      if ((i + side + 1) % 2 === 0) {
        for (let j = 0; j < 4; j++) {
          const k = z + j * 0.82 - 1.21
          prop(j === 1 ? 'wicker' : 'bowl', front, 0.797, k, 0.69)
          for (let l = 0; l < 39; l++) {
            let a = l * 2.4,
              R = 0.29 * Math.sqrt(l / 39)
            const s = 0.058 + r() * 0.016
            b.plain.egg(
              front + sin(a) * R,
              0.949 + 0.124 * (1 - R / 0.29) + r() * 0.044,
              k + cos(a) * R,
              s,
              s * 0.9,
              s,
              col([0x9ca530, 0xaf3228, 0xf19929, 0x7c3b26][j], 0.72 + r() * 0.45),
              null,
              7,
            )
          }
          prop('fruit', front - side * 0.23, 0.797, k - 0.32, 0.132)
        }
        prop('brass', x, 0.014, z, 0.57)
      } else {
        for (let j = 0; j < 4; j++) {
          for (let l = 0; l < 3 + (j % 2); l++) {
            b.linen.box(
              front,
              0.875 + l * 0.152,
              z + j * 0.83 - 1.28,
              1.1,
              0.161,
              0.74,
              dyes[(i + j * 2 + l) % 8],
              [0, r() * 0.11, 0],
            )
            b.linen.cyl(
              front - side * 0.473,
              0.86 + l * 0.152,
              z + j * 0.83 - 1.28,
              0.085,
              0.085,
              0.723,
              dyes[(i + j * 2 + l) % 8],
              14,
              [PI / 2, 0, 0],
            )
          }
        }
        panel(x + 1.5 * side, 1.72, z, 2.69, 2.33, 'carpet', (-side * PI) / 2)
        for (let j = 0; j < 7; j++) {
          b.linen.cyl(x + 0.81 * side, 1.124, z - 1.28 + 0.36 * j, 0.176, 0.176, 2.27, dyes[j], 14, [
            0.13 * cos(j),
            0,
            0.074 * sin(j),
          ])
        }
        block(x + side, z, 0.61, 2.89)
      }
      prop('wicker', x, 0.016, z + 1.33, 0.63)
      prop('brass', front, 0.01, z + 1.25, 0.43)
    }
  const canopy = tent(scene, 0, 3.72, 37, 6.88, 3.67, 0, 0xffecce, true, true)
  for (const s of [-1, 1])
    for (const d of [-1, 1]) {
      b.wood.cyl(3.25 * s, 1.97, 37 + 1.79 * d, 0.049, 0.049, 3.96, wood)
      b.gold.egg(3.25 * s, 3.99, 37 + 1.79 * d, 0.083, 0.173, 0.083, brass)
      b.wood.beam(v(3.25 * s, 3.48, 37 + 1.79 * d), v(2.64 * s, 3.86, 37 + 1.81 * d), 0.031, wood)
    }
  let offset = 0
  clocks.push((t, dt) => {
    offset += ((world.tie === 2 ? -1.22 : world.tie === 1 ? 0.23 : 0) - offset) * Math.min(1, 2.1 * dt)
    for (const { p, base, adjust } of cloths) {
      for (let j = 0; j < p.count; j++) {
        const a = base[j * 3],
          c = base[j * 3 + 2]
        p.array[j * 3 + 1] =
          base[j * 3 + 1] +
          sin(a * 3 + c + t * 2.8) * 0.036 +
          0.017 * sin(c * 3 - t * 4) +
          (adjust ? offset : 0)
      }
      p.needsUpdate = true
    }
  })
  // A pair of arms is long enough for a porter to pull the load.
  const cart = at(scene, 1.73, 0, 46.25),
    C = start(cart)
  C.wood.box(0, 0.685, 0, 1.28, 0.16, 2.39, wood)
  const wheels = []
  for (const d of [-1, 1]) {
    C.wood.box(0.593 * d, 0.95, 0, 0.105, 0.36, 2.34, wood)
    C.wood.box(0.48 * d, 0.736, -1.79, 0.084, 0.104, 2.36, wood)
    const wheel = at(cart, 0.757 * d, 0.61, 0),
      W = start(wheel)
    W.wood.add(new T.TorusGeometry(0.563, 0.061, 7, 32), 0, 0, 0, 1, 1, 1, wood, [0, PI / 2, 0])
    for (let j = 0; j < 6; j++) W.wood.box(0, 0, 0, 0.069, 1.097, 0.045, wood, [(j * PI) / 6, 0, 0])
    W.gold.cyl(0, 0, 0, 0.117, 0.117, 0.36, brass, 12, [0, 0, PI / 2])
    wheels.push(wheel)
  }
  for (let j = 0; j < 11; j++) {
    const q = j % 2 ? -1 : 1,
      y = 0.98 + Math.floor(j / 2) * 0.326
    C.linen.box(0.248 * q, y, 0, 0.561, 0.36, 1.83, dyes[(j % 3) + 1], [0, j * 0.015, 0.1 * cos(j)])
  }
  for (const d of [-1, 1]) C.linen.box(0, 2.809, 0.57 * d, 1.097, 0.043, 0.068, 0x83522d)
  world.cart = cart
  // A low awning sends the load out around the waterside of the stalls.
  const detour = new T.CatmullRomCurve3(
    [
      [1.73, 46.25],
      [1.74, 48.25],
      [3.11, 49.95],
      [7.68, 49.95],
      [9.07, 48.64],
      [9.21, 44.1],
      [9.21, 37.75],
    ].map(([x, z]) => v(x, 0, z)),
  )
  const highRoad = new T.LineCurve3(v(1.73, 0, 46.25), v(1.73, 0, 23.25))
  let applied = -1
  clocks.push((t, dt) => {
    if (!world.tie || applied === 1) return
    const route = world.tie === 1 ? highRoad : detour
    const p = (world.haul = Math.min(1, world.haul + (dt * 0.99) / route.getLength()))
    applied = p
    const path = route.getPointAt(p),
      dir = route.getTangentAt(p)
    cart.rotation.y = Math.atan2(-dir.x, -dir.z)
    cart.position.set(path.x, p >= 1 ? 0 : 0.012 * Math.abs(sin(t * 6)), path.z)
    for (const obj of wheels) obj.rotation.x = (-p * route.getLength()) / 0.61
  })
  // Weighing silver by the waterside.
  balance({ scene, b, start, block, clocks, world, wood, brass, r })
  // Mooring steps and lateen boats.
  for (let d of [-1, 1]) {
    b.slab.box(26 * d, -0.188, 50.86, 47, 0.45, 0.53, 0xe3b298)
    for (let j = 0; j < 6; j++) b.wood.cyl(d * (3.1 + j * 3), -0.2, 51, 0.146, 0.14, 1.71, wood)
  }
  const boats = []
  for (let i = 0; i < 4; i++) {
    const g = at(
      scene,
      [-0.13, -6, 9, -16][i],
      0,
      [55, 57, 56, 64][i],
      i === 0 ? 0 : i === 1 ? 0.31 : 0.73,
    )
    boats.push(g)
    const B = start(g)
    for (let s of [-1, 1]) {
      const hull = grid(40, 8, (u, f) => {
        const a = u * 2 - 1
        return [
          s * (0.61 + 0.52 * f) * (1 - Math.pow(Math.abs(a), 2.5)),
          -0.678 + f * 0.969 + Math.pow(a, 6) * 0.57,
          a * 4,
          undefined,
          u * 3,
          f,
        ]
      })
      B.wood.add(hull, 0, 0, 0, 1, 1, 1, wood, null, false)
      B.wood.box(s * 0.529, 0.16, 0, 0.12, 0.17, 5.9, wood)
    }
    for (let j = 0; j < 24; j++) {
      const a = j / 12 - 1
      B.wood.box(0, 0.045, a * 3.75, 1.93 * (1 - Math.abs(a) ** 2.5), 0.17, 0.307, wood)
    }
    if (i) {
      B.wood.cyl(0, 2, 0, 0.065, 0.047, 4, wood)
      tent(g, 0, 2.47, 0, 2.4, 4.11, 0.28, dyes[i])
    }
    for (let j = 0; j < 2; j++) prop('wicker', 0.46, 0.14, 1.1 + j * 0.78, 0.64, g)
  }
  world.boats = boats
  clocks.push((t, dt) =>
    boats.forEach((o, i) => {
      o.rotation.z = 0.017 * sin(0.94 * t + i)
      o.position.y = 0.057 * sin(1.39 * t + i)
    }),
  )
  // Twelve white tapers and moving pools of candle light.
  const flame = document.createElement('canvas')
  flame.width = flame.height = 96
  const f = flame.getContext('2d'),
    grad = f.createRadialGradient(48, 48, 0, 48, 48, 48)
  for (const [t, c] of [
    [0, '#ffffde'],
    [0.082, '#fff7a9'],
    [0.145, '#ffb636bf'],
    [0.36, '#ff801d54'],
    [1, '#ff661100'],
  ])
    grad.addColorStop(t, c)
  f.fillStyle = grad
  f.fillRect(0, 0, 96, 96)
  const spriteMap = new T.CanvasTexture(flame)
  evening({ scene, start, clocks, world, spriteMap })
  const lights = []
  for (let i = 0; i < 12; i++) {
    let a = (i * TAU) / 12 + PI / 12,
      R = 3.61,
      x = sin(a) * R,
      z = cos(a) * R,
      h = 0.984 + 0.157 * (i % 2),
      c = i % 2 ? brass : 0xe5daca
    const stand = at(scene, x, 0, z)
    const B = start(stand)
    B.gold.cyl(0, 0.144, 0, 0.18, 0.06, 0.222, c, 24)
    B.gold.cyl(0, 0.481, 0, 0.032, 0.023, 0.723, c, 16)
    B.gold.cyl(0, 0.808, 0, 0.042, 0.141, 0.077, c, 20)
    B.plain.cyl(0, (h + 0.83) / 2, 0, 0.039, 0.039, h - 0.83, 0xfff9d6, 18)
    for (let j = 0; j < 4; j++) B.gold.egg(0, 0.27 + j * 0.168, 0, 0.057, 0.054, 0.057, c)
    const g = new T.Sprite(
      new T.SpriteMaterial({
        map: spriteMap,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    )
    g.position.set(0, h + 0.073, 0)
    stand.add(g)
    const wick = new T.Mesh(
      new T.SphereGeometry(0.033, 8, 7),
      new T.MeshBasicMaterial({ color: 0xfff3ae, toneMapped: false }),
    )
    wick.position.copy(g.position)
    wick.scale.y = 2.13
    stand.add(wick)
    lights.push({ g, wick, stand })
  }
  const taper = (world.taper = at(scene, 0, 0, 0)),
    Taper = start(taper)
  Taper.gold.cyl(0, 0.061, 0, 0.022, 0.026, 0.19, brass, 12)
  Taper.gold.cyl(0, 0.164, 0, 0.046, 0.074, 0.022, brass, 14)
  Taper.plain.cyl(0, 0.264, 0, 0.021, 0.019, 0.203, 0xfff4c1, 14)
  const spark = lights[0].g.clone()
  spark.position.set(0, 0.392, 0)
  taper.add(spark)
  const flameTip = lights[0].wick.clone()
  flameTip.position.copy(spark.position)
  flameTip.scale.set(0.64, 1.13, 0.64)
  taper.add(flameTip)
  clocks.push((t) => {
    taper.visible = world.hour > 0.723
    spark.scale.setScalar(0.82 + 0.11 * sin(t * 14.4))
  })
  const glow = new T.PointLight(0xff9435, 0, 12, 1.6)
  glow.position.set(0, 1.66, 0)
  scene.add(glow)
  const lamp = new T.PointLight(0xffa054, 0, 12, 1.7)
  lamp.position.set(-2.4, 2, -33)
  scene.add(lamp)
  const desk = new T.PointLight(0xffa855, 0, 11, 1.75)
  desk.position.set(14, 2.16, 23.5)
  scene.add(desk)
  clocks.push((t) => {
    const hour = world.hour,
      dim = clamp((hour - 0.7) * 7)
    glow.intensity = (18 + 1.02 * cos(t * 5.7)) * dim
    lamp.intensity = 6 + dim * 18
    desk.intensity = 2.21 + dim * 12
    lights.forEach(({ g, wick, stand }, i) => {
      stand.visible = hour > 0.68
      g.visible = wick.visible = hour > 0.719 + i * 0.004
      g.scale.setScalar(1.23 + 0.13 * sin(i + t * 14.3))
      wick.rotation.z = 0.18 * cos(t * 11 + i)
    })
  })
}
