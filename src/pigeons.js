import * as T from 'three'
import { Batch, grid, TAU, PI, cos, sin, v, col, dice, mix, smooth, clamp } from './geometry.js'

// The bodies, two shoulder pivots and the fan of tail feathers share a flight path.
// The near pigeons can alight on the ground, flush at a footfall and settle again.
export function pigeons(scene, world) {
  const body = new Batch(),
    feather = new Batch(),
    r = dice(129),
    flocks = []
  // Taper the breast into the neck and swept crown, with a slate collar
  // and two rows of wing coverts over the long, barred primaries.
  const profile = [
    [0.044, 0.017, 0.042, 0.008, 0x9a9893],
    [0.053, 0.038, 0.078, 0.018, 0xc0c1bd],
    [0.077, 0.054, 0.119, 0.03, 0xd7d8d5],
    [0.104, 0.058, 0.118, 0.027, 0xbbbfc3],
    [0.119, 0.053, 0.101, 0.003, 0xb8bcbf],
    [0.131, 0.047, 0.072, -0.034, 0x999fa9],
    [0.138, 0.042, 0.058, -0.047, 0x4c5e62],
    [0.15, 0.041, 0.049, -0.057, 0x3f6b65],
    [0.163, 0.036, 0.039, -0.066, 0x655179],
    [0.176, 0.031, 0.035, -0.072, 0x3a595e],
    [0.19, 0.028, 0.032, -0.079, 0x656978],
    [0.201, 0.03, 0.036, -0.085, 0x858b98],
    [0.211, 0.03, 0.036, -0.087, 0x8c94a0],
    [0.222, 0.026, 0.03, -0.087, 0x9098a6],
    [0.23, 0.016, 0.019, -0.087, 0x9ba1a9],
    [0.233, 0.002, 0.002, -0.087, 0x999daa],
  ]
  for (let j = 0; j < profile.length - 1; j++) {
    const ring = grid(20, 2, (u, t) => {
      const a = TAU * u,
        A = profile[j],
        B = profile[j + 1]
      const v = (k) => mix(A[k], B[k], t)
      return [v(1) * sin(a), v(0), v(3) + v(2) * cos(a)]
    })
    body.add(ring, 0, 0, 0, 1, 1, 1, profile[j][4])
  }
  body.beam(v(0, 0.202, -0.116), v(0, 0.192, -0.151), 0.008, 0x4a3c39, 0.0015, 9)
  body.egg(0, 0.206, -0.12, 0.008, 0.004, 0.01, 0xdcd9ca)
  for (const s of [-1, 1]) {
    body.egg(s * 0.0275, 0.208, -0.099, 0.0047, 0.0054, 0.0056, 0xffa143)
    body.egg(s * 0.029, 0.208, -0.1, 0.0044, 0.0038, 0.0036, 0x181513)
    body.egg(s * 0.033, 0.2094, -0.101, 0.001, 0.001, 0.001, 0xffefd1)
    body.beam(v(0.025 * s, 0.069, 0), v(0.021 * s, 0.014, 0.007), 0.0038, 0xb45f5a)
    for (let j = -1; j <= 1; j++)
      body.beam(
        v(0.021 * s, 0.014, 0.007),
        v(0.021 * s + 0.013 * j, 0.004, -0.023 + 0.007 * Math.abs(j)),
        0.0025,
        0xb75d5c,
        0.0007,
      )
  }
  for (let j = -3; j <= 3; j++) {
    const a = 0.094 * j
    body.egg(0.072 * sin(a), 0.096, 0.139, 0.016, 0.004, 0.094, 0x555969, [0.192, a, 0], 6)
    body.egg(0.072 * sin(a), 0.1, 0.128, 0.016, 0.005, 0.072, 0xa7aab2, [0.192, a, 0], 6)
  }
  feather.egg(0.072, 0, 0.016, 0.088, 0.013, 0.054, 0xb5bac4, null, 12)
  for (let i = 0; i < 11; i++) {
    const a = (i - 4) * 0.116,
      x = cos(a),
      z = sin(a)
    feather.egg(
      0.186 * x,
      -0.015,
      0.022 + 0.186 * z,
      0.109 - 0.005 * i,
      0.0046,
      0.021,
      i < 5 ? 0x656878 : 0x9598a3,
      [0, -a, -0.117],
      8,
    )
    feather.egg(0.126 * x, -0.008, 0.022 + 0.126 * z, 0.073, 0.006, 0.016, 0x414452, [0, -a, -0.099], 8)
    feather.egg(0.113 * x, -0.003, 0.022 + 0.113 * z, 0.065, 0.006, 0.016, 0xd5d7dd, [0, -a, -0.086], 8)
    feather.egg(0.101 * x, 0.001, 0.022 + 0.101 * z, 0.044, 0.006, 0.019, 0x474c5c, [0, -a, -0.07], 7)
    feather.egg(0.088 * x, 0.008, 0.022 + 0.088 * z, 0.041, 0.009, 0.019, 0xc6c9ce, [0, -a, -0.057], 7)
  }
  const records = []
  function flock(n, x, y, z, spread, kind) {
    for (let i = 0; i < n; i++) {
      const a = TAU * r(),
        d = spread * Math.sqrt(r())
      records.push({
        x: x + cos(a) * d,
        y,
        z: z + sin(a) * d,
        kind,
        phase: r() * 31,
        shade: r(),
        i,
        start: -40,
      })
    }
  }
  flock(18, -23.11, 17.056, -22.93, 0, 'roof')
  flock(9, 6.2, 0, 19.13, 1.55, 'ground')
  flock(8, -12.72, 0, 47.76, 1.65, 'ground')
  flock(9, 32, 0, 7.25, 2.13, 'ground')
  flock(14, 0, 0, 0, 0, 'lake')
  const count = records.length,
    mat = new T.MeshStandardMaterial({ roughness: 0.79, vertexColors: true, side: T.DoubleSide })
  // Keep the jointed wing stroke and individual colours when a pigeon is a few pixels tall.
  const flight = new Batch(),
    tip = new Batch()
  flight.egg(0, 0.096, 0.012, 0.056, 0.058, 0.133, 0xbdbdc2, null, 9)
  flight.egg(0, 0.174, -0.076, 0.037, 0.056, 0.045, 0x727988, null, 7)
  flight.egg(0, 0.097, 0.155, 0.046, 0.009, 0.085, 0x6b6974, null, 6)
  tip.egg(0.141, 0, 0.018, 0.162, 0.012, 0.078, 0xaeafbc, null, 8)
  tip.egg(0.236, 0, 0.013, 0.084, 0.011, 0.057, 0x767983, null, 6)
  const sets = [
    [body, feather],
    [flight, tip],
  ].map(([b, f]) => [
    new T.InstancedMesh(b.build(), mat, count),
    new T.InstancedMesh(f.build(), mat, 2 * count),
  ])
  for (const m of sets.flat()) {
    m.castShadow = true
    m.receiveShadow = true
    m.frustumCulled = false
    scene.add(m)
  }
  const o = new T.Object3D(),
    wing = new T.Object3D()
  const white = new T.Color(0xfffcf6),
    gray = new T.Color(0x637386)
  for (const p of records) {
    if (p.kind === 'roof') {
      p.x = p.i < 9 ? -22.469 : -22.74 - (p.i - 9) * 0.55
      p.z = p.i < 9 ? -25.38 + p.i * 0.49 : -20.92
    }
    p.tint = p.i % 3 ? gray.clone().lerp(white, p.shade ** 2) : white
  }
  world.whistle = (t) => {
    for (const p of records) if (p.kind === 'roof') p.start = t + p.i * 0.042
  }
  const frustum = new T.Frustum(),
    clip = new T.Matrix4(),
    bounds = new T.Sphere(v(), 0.5)
  return (t, dt, camera) => {
    frustum.setFromProjectionMatrix(
      clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    for (const [birds, wings] of sets) birds.count = wings.count = 0
    const reach = 38 / Math.tan((camera.fov * PI) / 360) ** 2
    for (const p of records) {
      const { kind, phase, i } = p
      let x = p.x,
        y = p.y,
        z = p.z,
        bank = 0,
        fly = 0,
        yaw = phase + 0.42 * sin(0.78 * t + phase),
        pitch = 0
      const distance = Math.hypot(x - world.player.x, z - world.player.z)
      if (kind === 'ground' && !world.photo && !world.preview && distance < 2.1 && t - p.start > 10.1)
        p.start = t + r() * 0.2
      const age = t - p.start
      if (kind === 'lake') {
        const f = ((t - (world.castOff || 0)) * 0.074 + 0.58) % 2
        x = (f - 1) * 32 + 0.53 * i
        z = 59 + 0.46 * i + 0.35 * sin(t * 2.26 + phase)
        y = 1.72 + 0.86 * sin(phase + t * 0.71) + 0.137 * i
        bank = 0.14 * cos(phase + t * 0.56)
        yaw = -1.57
        fly = 1
      } else if (kind === 'roof' && age >= 0 && age < 18) {
        const a = (age * TAU) / 18,
          radius = 14.6 + i * 0.21
        const R = radius * (1 - cos(a)),
          L = radius * sin(a)
        x += 0.72 * L + 0.69 * R + 0.52 * sin(a * 5 + phase) * sin(a * 0.5)
        z += 0.69 * L - 0.72 * R
        y += (2.6 + 4.9 * p.shade) * sin(a * 0.5) + 0.62 * sin(a * 5) * sin(a * 0.5)
        yaw = PI + 0.808 + a
        bank = 0.3 + 0.18 * sin(a * 4 + phase)
        pitch = 0.15 * cos(a * 0.5)
        if (i % 5 === 0) pitch += TAU * smooth(3 + i * 0.18, 3.76 + i * 0.18, age)
        fly = smooth(0, 0.23, age) * (1 - smooth(17.6, 18, age))
      } else if (kind === 'ground' && age >= 0 && age < 9) {
        const a = (age * TAU) / 9,
          d = 2.51 + 1.66 * p.shade
        x += d * (1 - cos(a))
        z += d * sin(a)
        y = sin(a * 0.5) * (5 + 1.7 * sin(phase))
        yaw = PI + a
        fly = smooth(0, 0.163, age) * (1 - smooth(8.69, 9, age))
        bank = 0.23
        pitch = 0.4 * cos(a * 0.5)
      } else pitch = -0.31 * Math.pow(Math.max(0, sin(t * 3.96 + phase)), 4)
      bounds.center.set(x, y, z)
      const d = bounds.center.distanceToSquared(camera.position)
      if (d > 75 * 75 || (d > 16 * 16 && !frustum.intersectsSphere(bounds))) continue
      const [birds, wings] = sets[d > reach ? 1 : 0],
        k = birds.count++
      birds.setColorAt(k, p.tint)
      wings.setColorAt(2 * k, p.tint)
      wings.setColorAt(2 * k + 1, p.tint)
      o.position.set(x, y, z)
      o.rotation.set(pitch, yaw, bank, 'YXZ')
      o.scale.setScalar(0.89 + 0.134 * p.shade)
      o.updateMatrix()
      birds.setMatrixAt(k, o.matrix)
      for (let j = 0; j < 2; j++) {
        const s = j ? 1 : -1
        wing.position.set(s * 0.028, 0.122, -0.036)
        const flap = 0.17 + 1.04 * cos(t * (26 + 3 * p.shade) + phase)
        wing.rotation.set(0, -s * 1.38 * (1 - fly), s * (fly * flap - 1.04 * (1 - fly)), 'YXZ')
        wing.scale.set(s * mix(0.73, 1, fly), 1, mix(0.61, 1, fly))
        wing.updateMatrix()
        wings.setMatrixAt(k * 2 + j, wing.matrix.premultiply(o.matrix))
      }
    }
    for (const [birds, wings] of sets) {
      wings.count = birds.count * 2
      birds.visible = wings.visible = birds.count > 0
      if (birds.count) {
        birds.instanceMatrix.needsUpdate = wings.instanceMatrix.needsUpdate = true
        birds.instanceColor.needsUpdate = wings.instanceColor.needsUpdate = true
      }
    }
  }
}
