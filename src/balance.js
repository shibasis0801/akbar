import { contact } from './trades.js'
import { CircleGeometry } from 'three'
import { at, v, sin, cos, TAU, clamp } from './geometry.js'

// Tilt the actual beam around its axle. Pan chains stay vertical at each end.
export function balance({ scene, b, start, block, clocks, world, wood, brass, r }) {
  const X = -9.4,
    Z = 33.44,
    silver = 0xc2bbb2
  b.wood.box(X, 0.726, Z, 2.74, 0.143, 1.44, wood)
  block(X, Z, 2.75, 1.46)
  b.gold.cyl(X, 1.24, Z, 0.037, 0.022, 0.921, brass, 16)
  b.gold.cyl(X, 0.837, Z, 0.15, 0.085, 0.074, brass, 18)
  b.gold.egg(X, 1.727, Z, 0.044, 0.067, 0.044, brass)
  for (const s of [-1, 1]) b.wood.box(X + s, 0.34, Z, 0.17, 0.714, 1.27, wood)
  // Earlier round silver in the till. The square piece on the moving pan
  // remains separate and clear of the money changer's stock.
  const obverse = new CircleGeometry(1, 28).rotateX(-Math.PI / 2)
  const x0 = X - 0.808,
    z0 = Z + 0.384
  b.wood.box(x0, 0.819, z0, 0.872, 0.039, 0.495, wood)
  b.indigo.face(
    v(x0 - 0.418, 0.84, z0 + 0.231),
    v(x0 + 0.418, 0.84, z0 + 0.231),
    v(x0 + 0.418, 0.84, z0 - 0.231),
    v(x0 - 0.418, 0.84, z0 - 0.231),
    0xffefd6,
    [0, 0, 1, 0, 1, 0.57, 0, 0.57],
  )
  for (const s of [-1, 1]) {
    b.wood.box(x0 + s * 0.423, 0.873, z0, 0.021, 0.113, 0.491, wood)
    b.wood.box(x0, 0.873, z0 + s * 0.235, 0.86, 0.113, 0.024, wood)
    b.gold.box(x0, 0.93, z0 + s * 0.235, 0.86, 0.008, 0.024, brass)
    b.wood.box(x0 + s * 0.135, 0.866, z0, 0.016, 0.069, 0.454, wood)
  }
  for (let i = 0; i < 24; i++) {
    const x = x0 + (Math.floor(i / 8) - 1) * 0.276 + ((i % 2) - 0.5) * 0.107 + 0.008 * sin(12 * i)
    const z = z0 + (Math.floor((i % 8) / 2) - 1.5) * 0.101 + 0.009 * cos(i * 4)
    const count = 1 + ((i * 17) % 7)
    contact(b, x, 0.841, z, 0.059)
    for (let k = 0; k < count; k++)
      b.gold.cyl(
        x + 0.0018 * sin(k * 4),
        0.847 + k * 0.011,
        z,
        0.042,
        0.042,
        0.0105,
        k % 2 ? silver : 0xe0dacf,
        18,
      )
    b.rupee.add(
      obverse,
      x,
      0.843 + count * 0.011,
      z,
      0.041,
      1,
      0.041,
      0xfffbef,
      [0, i * 2.41, 0],
      false,
    )
  }
  // Lipped bezels, turned brass feet and a beam with a graduated pointer.
  b.gold.cyl(X, 0.848, Z, 0.137, 0.148, 0.01, 0xffd679, 32)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 16; i++) {
      const a = s * (0.032 + 0.056 * i)
      b.gold.box(
        X + 0.213 * sin(a),
        1.63 + 0.213 * cos(a),
        Z + 0.017,
        0.006,
        i % 4 ? 0.019 : 0.036,
        0.012,
        brass,
        [0, 0, -a],
      )
      if (i)
        b.gold.beam(
          v(X + 0.214 * sin(a), 1.63 + 0.214 * cos(a), Z),
          v(X + 0.214 * sin(a - s * 0.056), 1.63 + 0.214 * cos(a - s * 0.056), Z),
          0.007,
          brass,
        )
    }
  }
  const beam = at(scene, X, 1.63, Z),
    B = start(beam)
  B.gold.box(0, 0, 0, 1.23, 0.033, 0.036, brass)
  B.gold.cyl(0, 0, 0, 0.046, 0.046, 0.107, brass, 18, [Math.PI / 2, 0, 0])
  B.gold.egg(0, 0, 0.06, 0.026, 0.026, 0.019, 0x1c6557)
  B.gold.box(0, 0.095, 0.015, 0.012, 0.184, 0.013, brass)
  const pans = [],
    weights = []
  const coin = (g, x, y, z, w) => {
    g.gold.box(x, y, z, w, 0.012, w, silver)
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2
      g.gold.box(
        x + w * 0.398 * sin(a),
        y + 0.006,
        z + w * 0.398 * cos(a),
        w * 0.794,
        0.002,
        w * 0.026,
        0x7f786b,
        [0, a, 0],
      )
    }
    g.gold.egg(x, y + 0.006, z, w * 0.207, 0.002, w * 0.207, 0xece1cb, null, 10)
  }
  for (const sign of [-1, 1]) {
    const pan = at(scene, X + sign * 0.549, 1.63, Z),
      P = start(pan)
    pans.push({ sign, pan })
    P.gold.cyl(0, -0.489, 0, 0.168, 0.238, 0.052, brass, 36)
    P.gold.cyl(0, -0.462, 0, 0.23, 0.249, 0.01, 0xf1ca72, 36)
    for (let k = 0; k < 3; k++)
      P.gold.beam(
        v(0, 0, 0),
        v(0.233 * cos((k * TAU) / 3), -0.459, 0.233 * sin((k * TAU) / 3)),
        0.0045,
        brass,
      )
    for (let k = 0; k < 32; k++) {
      const a = (k * TAU) / 32
      P.gold.egg(
        0.214 * cos(a),
        -0.455,
        0.214 * sin(a),
        0.009,
        0.005,
        0.009,
        k % 4 ? 0xffda87 : 0x964329,
        null,
        6,
      )
    }
    if (sign < 0) {
      const rupee = at(pan, 0, -0.449, 0),
        R = start(rupee)
      coin(R, 0, 0, 0, 0.082)
      clocks.push((t) => {
        rupee.rotation.y = 0.28 + 0.16 * sin(2 * t)
        rupee.rotation.z = world.weigh?.motion * 0.08 || 0
      })
    } else {
      for (let i = 0; i < 3; i++) {
        const a = (TAU * i) / 3 + 0.34,
          d = 0.045 + i * 0.006,
          h = 0.035 + i * 0.026
        const piece = at(pan, 0.107 * sin(a), -0.455, 0.107 * cos(a)),
          C = start(piece)
        C.gold.cyl(0, h / 2, 0, d, d * 0.84, h, 0x775b34, 14)
        C.gold.cyl(0, h, 0, d * 0.82, d * 0.8, 0.012, brass, 14)
        C.gold.egg(0, h + 0.021, 0, 0.017, 0.02, 0.017, 0xc18337)
        weights.push(piece)
      }
    }
  }
  for (let j = 0; j < 21; j++) {
    const x = X + 0.196 + (j % 7) * 0.113,
      z = Z + 0.286 + Math.floor(j / 7) * 0.108
    contact(b, x, 0.798, z, 0.068)
    for (let k = 0; k < Math.floor(1.9 + r() * 5); k++)
      coin(b, x + r() * 0.009, 0.804 + k * 0.012, z, 0.067)
  }
  let angle = 0.03,
    speed = 0
  clocks.push((t, dt) => {
    const w = world.weigh,
      delta = w ? w.target - w.mask : 0
    const target = w ? clamp(delta * 0.066, -0.316, 0.316) : 0.025
    const steps = Math.ceil(dt * 90) || 1,
      s = dt / steps
    for (let i = 0; i < steps; i++) {
      speed += ((target - angle) * 72 - speed * 8.9) * s
      angle += speed * s
    }
    if (w) w.motion = speed
    beam.rotation.z = angle
    for (const { sign, pan } of pans) {
      pan.position.x = X + sign * 0.549 * cos(angle)
      pan.position.y = 1.63 + sign * 0.549 * sin(angle)
    }
    weights.forEach((piece, i) => (piece.visible = !!(w?.mask & (1 << i))))
  })
}
