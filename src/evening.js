import * as T from 'three'
import { at, PI, TAU, sin, cos, clamp, v } from './geometry.js'

export function evening({ scene, start, clocks, world, spriteMap }) {
  // The singers carry a small rope-laced barrel drum between the market and pool.
  const group = (world.drum = at(scene)),
    drum = start(group),
    gold = 0xd99643
  const ring = [
    [-0.302, 0.109],
    [-0.264, 0.129],
    [-0.19, 0.149],
    [-0.073, 0.168],
    [0.094, 0.16],
    [0.186, 0.143],
    [0.258, 0.118],
    [0.302, 0.097],
  ]
  for (let j = 1; j < ring.length; j++) {
    const [x, a] = ring[j - 1],
      [y, b] = ring[j]
    drum.wood.cyl((x + y) * 0.5, 0, 0, a, b, y - x, 0xbf6d2c, 28, [0, 0, -PI * 0.5])
    for (let k = 0; k < 16; k++) {
      const r = (k * TAU) / 16,
        s = r + 0.14
      drum.linen.beam(
        v(x, (a + 0.006) * sin(r + x * 0.55), (a + 0.006) * cos(r + x * 0.55)),
        v(y, (b + 0.006) * sin(r + y * 0.55), (b + 0.006) * cos(r + y * 0.55)),
        0.0048,
        0xffdf96,
      )
      drum.linen.beam(
        v(x, (a + 0.006) * sin(s - x * 0.55), (a + 0.006) * cos(s - x * 0.55)),
        v(y, (b + 0.006) * sin(s - y * 0.55), (b + 0.006) * cos(s - y * 0.55)),
        0.0038,
        0xffe1b1,
      )
    }
  }
  for (const s of [-1, 1]) {
    const rad = s < 0 ? 0.119 : 0.109
    drum.linen.cyl(0.305 * s, 0, 0, rad, rad, 0.021, 0xf7dcad, 30, [0, 0, PI * 0.5])
    drum.plain.cyl(0.317 * s, 0, 0, 0.056, 0.056, 0.003, 0x4d372c, 32, [0, 0, PI * 0.5])
    drum.gold.cyl(0.282 * s, 0, 0, rad + 0.013, rad + 0.013, 0.022, gold, 28, [0, 0, PI * 0.5])
    drum.linen.beam(v(s * 0.22, 0.148, 0.016), v(s * 0.12, 0.484, 0.368), 0.012, 0xb12117)
  }
  // Painted manuscript facing the visitors, on a low folding stand.
  const book = at(scene, -3.58, 0.04, -33.7, -0.42),
    B = start(book)
  for (const d of [-1, 1]) {
    B.wood.box(0, 0.27, 0, 0.84, 0.082, 0.38, 0xb9885b, [0, 0, d * 0.73])
    const page = at(book, 0.193 * d, 0.524, 0, d * 0.075),
      P = start(page)
    page.rotation.z = d * 0.348
    P.wood.box(0, -0.01, 0, 0.422, 0.058, 0.586, 0x85242b)
    P.plain.box(0, 0.018, 0, 0.399, 0.021, 0.561, 0xffecac)
    P[d > 0 ? 'horse' : 'audience'].face(
      v(-0.176, 0.03, 0.256),
      v(0.176, 0.03, 0.256),
      v(0.176, 0.03, -0.256),
      v(-0.176, 0.03, -0.256),
      0xffefde,
      [0, 0, 1, 0, 1, 1, 0, 1],
    )
  }
  // The distant lamps and pools of light share two instanced draws.
  const positions = [
    [-3.1, -32.98, 0.86],
    [16.4, 24.72, 0.82],
    [-7.97, 33.26, 0.65],
    [-6.7, 24.78, 0.63],
  ]
  for (const s of [-1, 1]) {
    for (const z of [31.4, 36, 41.2, 46.4]) positions.push([s * 2.95, z, 0.61])
    for (const x of [-14.1, -7.1, 7.1, 14.1]) positions.push([x, s * 15.23, 0.36])
    for (const z of [-10.3, -5, 5, 10.3]) positions.push([15.2 * s, z, 0.35])
    for (const x of [-5.3, 5.3]) positions.push([x, s * 25.6, 0.61])
  }
  const floorCount = positions.length
  positions.push(...world.windowLights)
  const lamps = start(),
    n = positions.length,
    mat = new T.Object3D()
  const flame = new T.InstancedMesh(
    new T.SphereGeometry(1, 7, 6),
    new T.MeshBasicMaterial({ color: 0xffefb7, toneMapped: false }),
    n,
  )
  const halos = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: spriteMap,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
    n,
  )
  const falloff = document.createElement('canvas')
  falloff.width = falloff.height = 128
  const c = falloff.getContext('2d'),
    g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, '#ff9a54e0')
  g.addColorStop(0.28, '#fd7c2896')
  g.addColorStop(0.65, '#d9531323')
  g.addColorStop(1, '#c5400100')
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
  const spill = new T.InstancedMesh(
    new T.PlaneGeometry().rotateX(-PI / 2),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(falloff),
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
    floorCount,
  )
  for (const mesh of [flame, halos, spill]) {
    mesh.frustumCulled = false
    scene.add(mesh)
  }
  positions.forEach(([x, z, h, window], i) => {
    if (window) {
      mat.position.set(x, h, z)
      mat.scale.set(0.159, 0.152, 0.159)
      mat.updateMatrix()
      flame.setMatrixAt(i, mat.matrix)
      return
    }
    lamps.gold.cyl(x, 0.038, z, 0.114, 0.058, 0.076, gold, 14)
    lamps.gold.cyl(x, h / 2, z, 0.026, 0.024, h - 0.079, 0xd29546)
    lamps.gold.egg(x, h * 0.69, z, 0.047, 0.05, 0.047, gold)
    lamps.gold.cyl(x, h - 0.04, z, 0.032, 0.109, 0.08, 0xc38539, 16)
    lamps.plain.cyl(x, h, z, 0.097, 0.093, 0.007, 0x4d2410, 14)
    mat.position.set(x, h + 0.041, z)
    mat.scale.set(0.019, 0.05, 0.02)
    mat.updateMatrix()
    flame.setMatrixAt(i, mat.matrix)
    mat.position.set(x, 0.036, z)
    mat.scale.setScalar(3.64)
    mat.updateMatrix()
    spill.setMatrixAt(i, mat.matrix)
  })
  clocks.push((t, dt, camera) => {
    const level = Math.max(clamp((world.hour - 0.701) * 12), clamp((0.071 - world.hour) * 14))
    halos.visible = flame.visible = spill.visible = level > 0
    if (level <= 0) return
    spill.material.opacity = level * 0.53
    halos.material.opacity = level
    mat.quaternion.copy(camera.quaternion)
    positions.forEach(([x, z, h, window], i) => {
      mat.position.set(x, h + 0.042, z)
      mat.scale.setScalar(
        (window ? 3.78 : 1.36) + 0.18 * cos(t * 9 + i) + 0.086 * sin(16 * t + i * 3.4),
      )
      mat.updateMatrix()
      halos.setMatrixAt(i, mat.matrix)
    })
    halos.instanceMatrix.needsUpdate = true
  })
}
