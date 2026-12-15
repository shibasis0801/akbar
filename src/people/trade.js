import * as T from 'three'
import { v, Batch, PI, TAU, dice, cos, sin, clamp } from '../geometry.js'
import { jointAt, bone } from './rig.js'

// Move goods with the animated joint rather than the actor's ground point.
// The broad basket stays level while its carrier walks and turns.
export function trade(scene, m, actors) {
  const base = new Batch(),
    r = dice(965)
  const basket = new T.LatheGeometry(
    [
      [0, 0],
      [0.161, 0],
      [0.258, 0.131],
      [0.275, 0.196],
      [0.261, 0.206],
      [0.229, 0.175],
      [0.147, 0.025],
      [0, 0.025],
    ].map((p) => new T.Vector2(...p)),
    20,
  )
  base.add(basket, 0, 0.032, 0, 1, 1, 1, 0xeaa45b, null, false)
  for (let j = 0; j < 6; j++) {
    const rim = new T.TorusGeometry(0.183 + j * 0.019, 0.011, 5, 18)
    base.add(rim, 0, 0.061 + 0.034 * j, 0, 1, 1, 1, 0xe7c58b, [PI / 2, 0, 0])
  }
  base.cyl(0, 0.026, 0, 0.117, 0.148, 0.052, 0xd2b391)
  for (let j = 0; j < 24; j++) {
    const a = 2.39 * j,
      d = 0.207 * Math.sqrt(j / 24)
    base.egg(
      d * cos(a),
      0.279 - 0.27 * d,
      d * sin(a),
      0.054,
      0.056,
      0.053,
      [0xc95226, 0xf4a738, 0xce3624][j % 3],
      null,
      6,
    )
  }
  const jar = new Batch()
  jar.add(
    new T.LatheGeometry(
      [
        [0.04, 0],
        [0.089, 0.029],
        [0.116, 0.126],
        [0.106, 0.183],
        [0.052, 0.231],
        [0.052, 0.272],
        [0.066, 0.286],
        [0.044, 0.29],
        [0.041, 0.26],
      ].map((p) => new T.Vector2(...p)),
      14,
    ),
    0,
    -0.318,
    0,
    1,
    1,
    1,
    0xecad62,
  )
  jar.add(new T.TorusGeometry(0.079, 0.012, 6, 16), 0, -0.057, 0, 1, 1, 1, 0xdfa646)
  const bundle = new Batch()
  bundle.box(0, -0.07, 0, 0.075, 0.124, 0.292, 0x9b3420)
  bundle.box(0, -0.07, 0, 0.081, 0.098, 0.293, 0xffe2ab)
  for (const s of [-1, 1]) bundle.box(0, -0.068, 0.092 * s, 0.086, 0.135, 0.018, 0xe2bf72)
  const groups = [base, jar, bundle].map((b, k) => {
    const o = new T.InstancedMesh(b.build(), k === 1 ? m.mat.gold : m.mat.linen, actors.length)
    o.castShadow = o.receiveShadow = true
    o.frustumCulled = false
    scene.add(o)
    return o
  })
  const obj = new T.Object3D()
  let h = v()
  return {
    clear() {
      for (const g of groups) g.count = 0
    },
    carry(p, frame, matrix) {
      const group = groups[p.cargo - 1]
      jointAt(frame, p.cargo === 1 ? bone.head : bone.handL, h).applyMatrix4(matrix)
      obj.position.copy(h)
      if (p.cargo === 1) obj.position.y += 0.207 * p.scale
      obj.rotation.set(0, p.a, p.cargo === 1 ? 0 : 0.11 * cos(frame * 0.049))
      obj.scale.setScalar(p.scale)
      obj.updateMatrix()
      group.setMatrixAt(group.count++, obj.matrix)
    },
    commit() {
      for (const g of groups) g.instanceMatrix.needsUpdate = true
    },
  }
}

export function addTrade({ world, add, walk, gathering }) {
  const r = dice(821)
  // Textile sellers and buyers under the arcades. Leave the centre of the cloth lane open.
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const z = 32.6 + j * 4.74
      add([9, 10, 4, 3][j], sign * 8.54, z - 0.46, -sign * 1.61, 'gesture')
      add([1, 5, 11, 9][j], sign * 9.83, z + 0.21, sign * 1.23, j % 2 ? 'stand' : 'explain').cargo =
        j % 2 ? 2 : 0
    }
    for (let i = 0; i < 5; i++) {
      const x = sign * (12.8 + i * 6.2)
      gathering(x, 48.3, 3, 0.83)
    }
    walk(sign * 10.87, 49.45, sign * 29, -0.31, 6, 1)
    walk(sign * 9.13, 46.9, 0, -16, 3, 1)
    walk(sign * 17.77, -18.26, 0, 36, 5, 2)
    walk(sign * 13.4, 17.79, -sign * 10.24, 0, 3, 3)
    walk(sign * 12.82, -17.91, -sign * 10.8, 0, 2, 2)
  }
  // Merchants on the small covered launches.
  for (const i of [2, 3, 4, 5, 6, 7, 8]) {
    const p = add([5, 10, 3, 4][i % 4], 0, 0, 0, 'stand')
    p.launch = i
    if (i === 2 || i === 3 || i === 4) {
      const q = add([0, 1, 9][i - 2], 0, 0, 0, 'gesture')
      q.launch = i
      q.bow = true
    }
  }
  // Upstairs spectators on the second and third storeys of the Panch Mahal.
  for (const [y, z, x, count] of [
    [5.39, -17.88, -29.94, 7],
    [9.61, -19.65, -28.93, 6],
    [13.43, -21.67, -27.63, 4],
  ]) {
    for (let j = 0; j < count; j++) {
      const p = add(
        [2, 6, 9, 0, 5, 4][(Math.floor(y) + j) % 6],
        x + j * 1.47,
        z + r() * 0.37,
        PI + 0.63 * cos(j * 5),
        j % 2 ? 'stand' : 'gesture',
        '',
        0.91 + r() * 0.14,
      )
      p.y = y
    }
  }
  for (const [x, z, n] of [
    [31, 22, 5],
    [45, 28, 4],
    [29.15, 6, 3],
    [39.4, 3.38, 4],
    [38, -14, 3],
    [-15.36, 21.77, 3],
    [-45, 18.43, 3],
    [-24, 12, 4],
    [-43, -12, 3],
    [6, -31, 2],
    [-11, -25, 3],
    [-30, -32, 3],
    [-24, 30.52, 4],
    [14, 35, 3],
    [-50, 37.2, 3],
    [21, 32, 5],
    [-8.31, 16.21, 3],
  ]) {
    gathering(x, z, n, 1.23)
  }
  // These groups arrive at dusk to hear the musicians and leave late.
  let listeners = []
  for (const s of [-1, 1])
    for (let j = 0; j < 9; j++) {
      const x = s * (2.5 + j * 1.41)
      const p = add(
        [6, 1, 9, 10, 4, 2, 3, 5, 0][(j + (s > 0 ? 2 : 0)) % 9],
        x,
        0,
        0,
        j % 4 === 0 ? 'gesture' : 'stand',
      )
      listeners.push({ p, x, z: 15.37 + r() * 0.49 })
    }
  return (t) => {
    for (const { p, x, z } of listeners) {
      const h = world.hour
      const a = clamp((h - 0.65 - 0.004 * (p.seed % 11)) / 0.046) * clamp((1.012 - h) / 0.079)
      p.x = x
      p.z = z + (1 - a) * 2.76
      p.absent = a <= 0
      p.a = Math.atan2(x, p.z) + 0.11 * cos(t * 0.89 + p.seed)
      p.loop = a > 0.01 && a < 0.985 ? 'stroll' : 'stand'
    }
  }
}
