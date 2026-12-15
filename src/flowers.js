import * as T from 'three'
import { Batch, v, at, col, PI, TAU, sin, cos, smooth, dice } from './geometry.js'
import { contact } from './trades.js'

// Local +Z faces east. The west hall and the flower market share workshop
// techniques, colours and materials. Each is a separate, optional encounter.
const gold = 0xf8bd53,
  rim = 0xffde91,
  walnut = 0xb06741,
  vermilion = 0xb52219,
  ivory = 0xffedc9
const petals = [0xff9a25, 0xff5a19, 0xffc339, 0xb61333, 0xffebaf]

function bloom(batch, x, y, z, size, hue) {
  for (let i = 0; i < 8; i++) {
    const a = (TAU * i) / 8
    batch.egg(
      x + size * 0.46 * sin(a),
      y,
      z + size * 0.46 * cos(a),
      size * 0.26,
      size * 0.24,
      size * 0.56,
      hue,
      [0, a, 0],
      5,
    )
  }
  batch.egg(x, y + size * 0.22, z, size * 0.35, size * 0.23, size * 0.35, 0xffbc35, null, 7)
}

function festoon(b, from, to, sag, count, r) {
  let last
  for (let j = 0; j <= count; j++) {
    const f = j / count,
      p = v().lerpVectors(from, to, f)
    p.y -= sag * 4 * f * (1 - f)
    p.z += 0.025 * sin(PI * f)
    const rad = 0.029 + r() * 0.014
    if (last) b.linen.beam(last, p, 0.006, 0x8c7730)
    const c = [0xe74a16, 0xfaa018, 0xffbc26, 0xffde6d, 0xfff5de, 0xffeac2, 0xcb263b, 0xdc2724][
      (j >> 1) % 8
    ]
    b.plain.egg(p.x, p.y, p.z, rad, rad * 1.13, rad, col(c, 0.87 + r() * 0.4), [0, j, j], 6)
    if (j % 4 === 0)
      b.plain.egg(
        p.x,
        p.y - 0.038,
        p.z - 0.009,
        0.016,
        0.071,
        0.009,
        0x537232,
        [0, 0, (r() - 0.5) * 1.5],
        5,
      )
    last = p
  }
}

function shrine(b, r) {
  // Painted wooden plinth, projecting offering shelf and silk runner.
  const { wood, gold: metal, plain } = b
  for (const [y, w, h, d, tint] of [
    [0.059, 1.86, 0.11, 1.02, walnut],
    [0.17, 1.77, 0.12, 0.94, vermilion],
    [0.444, 1.63, 0.48, 0.83, walnut],
    [0.706, 1.87, 0.09, 0.99, vermilion],
    [0.772, 1.94, 0.062, 1.13, walnut],
  ]) {
    wood.box(0, y, 0.186, w, h, d, tint)
    metal.box(0, y + h * 0.43, 0.19, w + 0.008, 0.012, d + 0.006, gold)
  }
  b.madder.face(
    v(-0.73, 0.69, 0.662),
    v(0.73, 0.69, 0.662),
    v(0.73, 0.134, 0.662),
    v(-0.73, 0.134, 0.662),
    ivory,
    [0, 0, 1.6, 0, 1.6, 0.66, 0, 0.66],
  )
  b.indigo.face(
    v(-0.936, 0.807, 0.738),
    v(0.936, 0.807, 0.738),
    v(0.936, 0.807, -0.364),
    v(-0.936, 0.807, -0.364),
    0xfff4da,
    [0, 0, 1, 0, 1, 0.6, 0, 0.6],
  )
  for (const s of [-1, 1]) {
    metal.box(s * 0.756, 0.425, 0.672, 0.029, 0.56, 0.025, gold)
    for (let k = 0; k < 7; k++) metal.egg(s * 0.756, 0.18 + k * 0.081, 0.695, 0.015, 0.015, 0.009, rim)
  }
  // The original manuscript leaf includes margins outside the painted field.
  wood.box(0, 1.545, -0.136, 1.32, 1.56, 0.133, walnut)
  metal.box(0, 1.56, -0.057, 0.994, 1.409, 0.034, rim)
  plain.box(0, 1.56, -0.032, 0.962, 1.38, 0.02, 0x76241d)
  b.govardhan.face(
    v(-0.46, 0.89, -0.016),
    v(0.46, 0.89, -0.016),
    v(0.46, 2.23, -0.016),
    v(-0.46, 2.23, -0.016),
    col(0xfff3df, 1.7),
    [0.102, 0.065, 0.9, 0.065, 0.9, 0.899, 0.102, 0.899],
  )
  for (const side of [-1, 1]) {
    const x = side * 0.634
    wood.cyl(x, 1.535, 0.156, 0.065, 0.054, 1.443, vermilion, 12)
    for (const sign of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        const w = 0.107 - 0.012 * k
        metal.cyl(
          x,
          1.55 + sign * (0.681 - 0.054 * k),
          0.156,
          w,
          w * 0.97,
          0.044,
          k % 2 ? gold : rim,
          12,
        )
      }
    }
    for (let k = 0; k < 11; k++) metal.cyl(x, 1.079 + k * 0.093, 0.156, 0.069, 0.069, 0.015, gold, 12)
    // Open side leaves with recessed gilded panels.
    const rot = [0, -side * 0.68, 0]
    wood.box(side * 0.821, 1.53, 0.055, 0.46, 1.44, 0.067, vermilion, rot)
    for (let j = 0; j < 3; j++) {
      const y = 1.076 + 0.456 * j
      metal.box(side * 0.849, y, 0.089, 0.347, 0.395, 0.021, gold, rot)
      wood.box(side * 0.855, y, 0.097, 0.319, 0.364, 0.027, 0x984734, rot)
      metal.box(side * 0.868, y, 0.111, 0.17, 0.17, 0.02, gold, [0, -side * 0.68, PI / 4])
      metal.egg(side * 0.886, y, 0.13, 0.043, 0.043, 0.041, rim)
    }
    festoon(b, v(0.683 * side, 2.303, 0.297), v(0.551 * side, 0.905, 0.29), 0.052, 24, r)
    festoon(b, v(0, 2.351, 0.306), v(side * 0.69, 2.332, 0.308), 0.115, 14, r)
    for (let j = 0; j < 5; j++) {
      const x = side * (0.76 + j * 0.04)
      bloom(plain, x, 0.834, 0.337 + 0.071 * j, 0.045, petals[j])
    }
  }
  for (const [y, w, h, d] of [
    [2.298, 1.58, 0.109, 0.674],
    [2.373, 1.85, 0.052, 0.812],
    [2.451, 1.56, 0.12, 0.712],
    [2.535, 1.356, 0.072, 0.604],
  ]) {
    wood.box(0, y, 0.015, w, h, d, vermilion)
    metal.box(0, y + 0.5 * h, 0.015, w + 0.016, 0.016, d + 0.016, rim)
  }
  for (let j = -4; j <= 4; j++) {
    const x = j * 0.141,
      y = 2.571
    metal.egg(x, y + 0.059, 0, 0.071, 0.077, 0.071, gold)
    metal.cyl(x, y + 0.163, 0, 0.043, 0.002, j === 0 ? 0.255 : 0.127, rim, 9)
  }
  for (let j = -8; j <= 8; j++) {
    const x = j * 0.104
    metal.egg(x, 2.33, 0.392, 0.024, 0.037, 0.022, rim)
    metal.cyl(x, 2.281, 0.392, 0.029, 0.006, 0.045, gold)
  }
  // A thali, kumkum, petals, water vessel and two small lit oil lamps.
  contact(b, 0, 0.81, 0.45, 0.357)
  metal.cyl(0, 0.823, 0.45, 0.184, 0.238, 0.024, gold, 36)
  metal.cyl(0, 0.841, 0.45, 0.238, 0.238, 0.016, rim, 36)
  plain.cyl(0, 0.851, 0.45, 0.219, 0.219, 0.006, 0x9d5125, 36)
  for (let j = 0; j < 25; j++) {
    const a = j * 2.4,
      d = 0.123 + r() * 0.069
    plain.egg(
      d * cos(a),
      0.86,
      d * sin(a) + 0.45,
      0.009,
      0.005,
      0.024,
      petals[j % 5],
      [0.12, a * 2, 0],
      5,
    )
  }
  metal.egg(-0.289, 0.904, 0.142, 0.105, 0.106, 0.105, gold, null, 16)
  metal.cyl(-0.289, 1.005, 0.142, 0.045, 0.073, 0.074, rim, 16)
  plain.cyl(-0.289, 1.044, 0.142, 0.066, 0.065, 0.004, 0x4e2e15, 16)
  for (const side of [-1, 1]) {
    const x = side * 0.47
    contact(b, x, 0.81, 0.499, 0.156)
    metal.cyl(x, 0.828, 0.49, 0.085, 0.065, 0.038, gold, 18)
    metal.cyl(x, 0.884, 0.49, 0.029, 0.023, 0.109, rim, 12)
    metal.cyl(x, 0.941, 0.49, 0.059, 0.111, 0.054, gold, 22)
    plain.cyl(x, 0.97, 0.49, 0.097, 0.097, 0.006, 0x7b3614, 20)
    plain.beam(v(x, 0.971, 0.502), v(x, 0.989, 0.576), 0.009, ivory, 0.006)
    bloom(plain, side * 0.321, 0.83, 0.59, 0.066, 0xdb3e50)
    metal.cyl(side * 0.336, 0.848, 0.352, 0.043, 0.064, 0.065, rim, 16)
    plain.cyl(side * 0.336, 0.891, 0.352, 0.061, 0.022, 0.028, side > 0 ? 0xa61b16 : 0xffca54, 14)
  }
}

const tub = 0
function mixingTable(b, r) {
  const { wood, gold: metal, plain } = b
  for (const s of [-1, 1])
    for (const k of [-1, 1]) {
      wood.cyl(tub + s * 0.96, 0.376, 0.675 + k * 0.312, 0.051, 0.069, 0.722, walnut)
      metal.cyl(tub + s * 0.96, 0.15, 0.675 + k * 0.312, 0.059, 0.062, 0.056, gold)
    }
  wood.box(tub, 0.727, 0.675, 2.441, 0.112, 0.93, walnut)
  metal.box(tub, 0.719, 1.15, 2.435, 0.016, 0.019, rim)
  b.indigo.face(
    v(tub - 1.185, 0.787, 1.143),
    v(tub + 1.185, 0.787, 1.143),
    v(tub + 1.185, 0.787, 0.217),
    v(tub - 1.185, 0.787, 0.217),
    ivory,
    [0, 0, 2, 0, 2, 0.36, 0, 0.36],
  )
  contact(b, tub, 0.79, 0.674, 0.49)
  metal.cyl(tub, 0.813, 0.661, 0.239, 0.251, 0.05, gold, 32)
  metal.cyl(tub, 0.9, 0.661, 0.26, 0.389, 0.158, gold, 48)
  const lip = new T.TorusGeometry(0.393, 0.022, 10, 56)
  metal.add(lip, tub, 1.0, 0.661, 1, 1, 1, rim, [PI / 2, 0, 0])
  lip.dispose()
  // The flared inside of the vessel is darker below the lip.
  metal.cyl(tub, 0.981, 0.661, 0.391, 0.398, 0.011, 0x9c5314, 56)
  metal.cyl(tub + 0.816, 0.825, 0.65, 0.242, 0.304, 0.071, gold, 24)
  plain.cyl(tub + 0.816, 0.862, 0.65, 0.282, 0.282, 0.012, 0x7c2811, 24)
  for (let j = 0; j < 96; j++) {
    const a = j * 2.4,
      d = 0.259 * Math.sqrt(r())
    plain.egg(
      tub + 0.816 + cos(a) * d,
      0.892 + (0.266 - d) * 0.46,
      0.65 + sin(a) * d,
      0.019,
      0.009,
      0.049,
      petals[j % 3],
      [r(), a, 0],
      5,
    )
  }
  for (let j = 0; j < 32; j++) {
    const x = tub + 0.23 + r() * 0.75
    plain.egg(x, 0.798, 0.97 + 0.14 * r(), 0.012, 0.004, 0.034, petals[j % 3], [0, j, 0], 5)
  }
  // A folded length for Vrindavan, with a narrow bird-patterned end.
  for (let j = 0; j < 3; j++) {
    const x = tub - 0.82 + 0.012 * j,
      y = 0.819 + j * 0.068
    b.linen.box(x, y, 0.692, 0.694, 0.069, 0.706, 0xb21b18)
    b.linen.cyl(x, y, 1.043, 0.033, 0.033, 0.689, vermilion, 12, [0, 0, PI / 2])
    metal.box(x, y, 1.078, 0.684, 0.005, 0.006, gold)
  }
  const left = tub - 0.934,
    right = tub - 0.668
  for (const x of [left - 0.016, right + 0.016]) {
    metal.box(x, 0.992, 0.72, 0.012, 0.004, 0.731, rim)
    metal.box(x, 0.805, 1.088, 0.012, 0.373, 0.005, rim)
  }
  b.birds.face(
    v(left, 0.991, 1.088),
    v(right, 0.991, 1.088),
    v(right, 0.991, 0.359),
    v(left, 0.991, 0.359),
    ivory,
    [0, 0, 0.641, 0, 0.641, 0.75, 0, 0.75],
  )
  b.birds.face(
    v(left, 0.614, 1.088),
    v(right, 0.614, 1.088),
    v(right, 0.991, 1.088),
    v(left, 0.991, 1.088),
    ivory,
    [0, 0.58, 0.641, 0.58, 0.641, 1, 0, 1],
  )
  for (const y of [0.63, 0.654, 0.982]) metal.box(tub - 0.801, y, 1.092, 0.302, 0.009, 0.006, rim)
}

function litLamps(root, spriteMap) {
  const lamps = []
  const light = new T.SpriteMaterial({
    map: spriteMap,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  })
  const oil = new T.MeshBasicMaterial({ color: 0xffefa6, toneMapped: false })
  const drop = new T.SphereGeometry(0.012, 8, 6)
  for (const side of [-1, 1]) {
    const flame = new T.Mesh(drop, oil)
    const halo = new T.Sprite(light)
    root.add(flame, halo)
    flame.position.set(0.47 * side, 1.011, 0.574)
    halo.position.copy(flame.position)
    lamps.push({ flame, halo, side })
  }
  return (t) => {
    for (const { flame, halo, side } of lamps) {
      const q = sin(t * 8 + side * 3.2) + sin(t * 11 + side * 2.138) * 0.6
      flame.scale.y = 2.462 + 0.301 * q
      flame.rotation.z = 0.165 * q
      halo.scale.setScalar(0.387 + q * 0.024)
    }
  }
}

// Petal silhouettes, orbiting once as they fall, then drifting in the vat.
// The water and the offering restore from the same visit flags as the story.
export function flowers({ scene, start, clocks, world, block, mat, spriteMap }) {
  const r = dice(702)
  const west = at(scene, -61, 0.215, 28, PI / 2)
  west.name = 'West hall'
  shrine(start(west), r)
  // Soft reflected light on the painted field, even at night.
  mat.govardhan.emissiveMap = mat.govardhan.map
  mat.govardhan.emissive.setRGB(0.3, 0.224, 0.139)
  const light = litLamps(west, spriteMap)
  const flower = at(west)
  flower.name = 'Rose on the thali'
  const offering = start(flower)
  bloom(offering.plain, 0, 0, 0, 0.105, 0xf65279)
  bloom(offering.plain, 0, 0.033, 0, 0.071, 0xffb4b7)
  const arcade = at(scene, -9.38, 0, 21.98, PI / 2)
  arcade.name = 'Flower arcade'
  const b = start(arcade)
  mixingTable(b, r)
  block(-8.705, 21.98, 1.009, 2.429, 0.42)
  for (const end of [-1, 1]) {
    festoon(b, v(0, 3.565, 1.884), v(end * 1.593, 3.674, 1.884), 0.422, 29, r)
    festoon(b, v(end * 1.438, 3.57, 1.892), v(end * 1.406, 2.32, 1.892), 0.089, 21, r)
    festoon(b, v(0, 0.729, 1.182), v(end * 1.156, 0.729, 1.182), 0.234, 19, r)
  }
  // Concentric mesh rings catch the light differently as the dye moves.
  // Bake the shadow under the rolled rim into the vertex colours.
  const skin = new T.RingGeometry(0, 0.377, 64, 18)
  const positions = skin.attributes.position
  const tint = []
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i),
      y = positions.getY(i)
    const d = Math.hypot(x, y)
    const wave = sin(46 * d + 2.8 * sin(7 * y)) + 0.55 * cos(49 * x + 26 * y)
    positions.setZ(i, 0.0016 * wave)
    const shade = (1 + 0.105 * wave) * (1 - 0.88 * smooth(0.228, 0.375, d))
    tint.push(shade, shade, shade)
  }
  skin.setAttribute('color', new T.Float32BufferAttribute(tint, 3))
  skin.computeVertexNormals()
  const water = new T.Mesh(
    skin,
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.158,
      metalness: 0.15,
      envMap: mat.gold.envMap,
      envMapIntensity: 0.43,
    }),
  )
  water.name = 'Tesu water'
  water.rotation.x = -PI / 2
  water.position.set(0, 0.996, 0.661)
  arcade.add(water)
  const clear = new T.Color(0x385454),
    steeped = new T.Color(0xff6a04)
  const petal = new Batch()
  petal.egg(0, 0, 0, 0.014, 0.006, 0.041, ivory, null, 6)
  const loose = new T.InstancedMesh(petal.build(), mat.plain, 46)
  const piece = new T.Object3D()
  loose.frustumCulled = false
  const leaves = Array.from({ length: loose.count }, (_, i) => {
    loose.setColorAt(i, col(petals[i % 3]))
    return { start: r() * 0.52, d: 0.345 * Math.sqrt(r()), angle: i * 2.39996 }
  })
  arcade.add(loose)
  clocks.push((t, dt, camera) => {
    const eye = camera.position
    west.visible = eye.x < -34 && Math.abs(eye.z - 28) < 20
    if (west.visible) {
      light(t)
      flower.visible = world.visits.includes('flower')
      const u = smooth(0, 0.712, t - (world.flowerAt ?? -10))
      flower.position.set(
        0.213 * (1 - u),
        0.886 + 0.207 * (1 - u) + 0.226 * sin(PI * u),
        0.45 + 0.672 * (1 - u),
      )
      flower.rotation.set(0.32 * (1 - u), 1.45 * u, 0)
    }
    const dist = eye.distanceToSquared(arcade.position)
    arcade.visible = dist < 44 * 44
    if (!arcade.visible) return
    const active = world.visits.includes('holi')
    const elapsed = t - (world.holiAt ?? -10)
    const amount = active ? smooth(0.42, 2.2, elapsed) : 0
    water.rotation.z = 0.11 * t + 2.1 * amount
    water.material.color.copy(clear).lerp(steeped, amount)
    water.material.emissive.setRGB(0.134 * amount, 0.024 * amount, 0)
    loose.visible = active && dist < 225
    if (!loose.visible) return
    for (let i = 0; i < leaves.length; i++) {
      const leaf = leaves[i]
      const q = smooth(0, 0.61, elapsed - leaf.start)
      const a = leaf.angle + 2.6 * smooth(0.29, 2.43, elapsed) + t * 0.077
      const d = leaf.d * (0.89 + 0.11 * sin(a + 1.4 * t))
      piece.position.set(
        (1 - q) * (0.84 + 0.18 * cos(a)) + q * d * sin(a),
        0.976 + 0.025 * q + sin(PI * q) * (0.37 + 0.11 * cos(a)) + 0.003 * sin(2.66 * t + i),
        0.661 + d * cos(a),
      )
      piece.rotation.set((1 - q) * a, 0.6 * a + 2.48 * q, 0.13 * sin(i + t))
      piece.updateMatrix()
      loose.setMatrixAt(i, piece.matrix)
    }
    loose.instanceMatrix.needsUpdate = true
  })
}
