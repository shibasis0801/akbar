import * as T from 'three'
import { v, at, PI, TAU, sin, cos, grid, col, clamp, dice } from './geometry.js'

const wood = 0xffefca,
  edge = 0xd39450,
  hemp = 0xe4c792,
  red = 0x973020
const bend = (z) => Math.pow(Math.abs(z) / 4, 4)
const half = (z) => 1.12 * (1 - Math.pow(Math.abs(z) / 4, 2.45))
const sheer = (z) => 0.33 + 0.59 * bend(z)
function rope(b, a, c, sag, thick = 0.018) {
  let before = a
  for (let i = 1; i <= 16; i++) {
    const p = v().lerpVectors(a, c, i / 16)
    p.y -= sag * sin((i * PI) / 16)
    b.beam(before, p, thick, hemp, thick, 6)
    before = p
  }
}
function coil(B, x, y, z, r, count) {
  for (let i = 0; i < count; i++) {
    const rad = r + 0.028 * (i % 4),
      h = y + 0.035 * Math.floor(i / 4)
    const twist = new T.TorusGeometry(rad, 0.017, 6, 30)
    B.linen.add(
      twist,
      x + 0.012 * cos(i),
      h,
      z + 0.014 * sin(i),
      1,
      1.19,
      1,
      hemp,
      [PI / 2, 0, 0.12 * cos(i)],
      false,
    )
  }
}
function parcel(B, x, y, z, dye, scale = 1) {
  const w = 0.72 * scale,
    h = 0.37 * scale,
    d = 0.56 * scale
  B.linen.box(x, y + 0.5 * h, z, w, h, d, dye)
  for (const side of [-1, 1]) {
    B.linen.cyl(x + side * w * 0.5, y + h * 0.5, z, h * 0.5, h * 0.5, d, dye, 12, [PI / 2, 0, 0])
    B.linen.box(x + side * 0.254 * w, y + 0.5 * h, z, 0.029, h + 0.019, d + 0.013, hemp)
  }
  B.linen.box(x, y + 0.51 * h, z, w + h + 0.006, h + 0.015, 0.025, hemp)
  B.linen.egg(x + w * 0.26, y + h + 0.021, z, 0.044, 0.034, 0.04, hemp)
}
function hull(B, detail, i) {
  const r = dice(i * 32 + 1),
    top = i % 3 === 1 ? 0x15555b : red
  for (let s of [-1, 1]) {
    // Overlapping strakes turn up into the stem. The inside has separate ribs and gunwales.
    for (let j = 0; j < 6; j++) {
      const plank = grid(detail ? 46 : 24, 2, (u, t) => {
        const z = (u - 0.5) * 8,
          f = (j + t) / 6
        return [
          s * (0.49 + 0.51 * f + 0.013 * (1 - t)) * half(z),
          sheer(z) - 1.24 * (1 - f),
          z,
          undefined,
          u * 3,
          0.12 * j + 0.117 * t,
        ]
      })
      B.wood.add(plank, 0, 0, 0, 1, 1, 1, col(wood, 0.67 + 0.4 * r()), null, false)
    }
    let prev
    for (let k = 0; k <= 28; k++) {
      const z = k / 3.5 - 4,
        a = v(s * half(z), sheer(z), z)
      if (prev) {
        B.wood.beam(prev, a, 0.053, wood, 0.053, 9)
        B.linen.beam(
          prev.clone().add(v(s * 0.022, -0.078, 0)),
          a.clone().add(v(s * 0.022, -0.078, 0)),
          0.051,
          top,
        )
        B.gold.beam(
          prev.clone().add(v(s * 0.038, -0.125, 0)),
          a.clone().add(v(s * 0.038, -0.125, 0)),
          0.017,
          edge,
        )
      }
      if (k % 2 === 1) {
        B.wood.beam(v(0.78 * a.x, -0.059, z), a, 0.047, wood)
        B.gold.egg(a.x, a.y + 0.049, z, 0.021, 0.012, 0.022, edge)
      }
      prev = a
    }
    B.wood.beam(v(0, 0.075, 3.83 * s), v(0, 1.07, 4.045 * s), 0.083, wood, 0.058)
    B.gold.cyl(0, 1.056, 4.045 * s, 0.087, 0.083, 0.096, edge, 14)
    B.gold.egg(0, 1.186, 4.045 * s, 0.074, 0.121, 0.074, edge, null, 14)
  }
  for (let j = 0; j < 29; j++) {
    const z = (j - 14) * 0.257,
      h = 0.126 + 0.22 * bend(z)
    B.wood.box(0, h - 0.052, z, half(z) * 1.89, 0.102, 0.253, col(wood, 0.67 + r() * 0.5))
    if (detail)
      for (let s of [-1, 1]) B.gold.cyl(s * half(z) * 0.81, h, z, 0.014, 0.014, 0.009, 0x916949, 8)
  }
  if (detail) {
    for (const z of [-1.91, 2.1]) {
      B.wood.box(0, 0.337, z, half(z) * 2 + 0.15, 0.104, 0.31, wood)
      for (const s of [-1, 1])
        for (let k = 0; k < 4; k++)
          B.linen.box((half(z) - 0.103 + 0.025 * k) * s, 0.269, z, 0.018, 0.253, 0.324, hemp)
    }
    rope(B.linen, v(0, 0.78, -3.93), v(0.34, 0.182, -2.48), 0.15, 0.021)
    coil(B, 0.13, 0.208, -2.47, 0.112, 9)
    // The painter's case, bronze fastenings, wrapped sheets, tucked brushes.
    B.wood.box(-0.47, 0.303, -1.27, 0.703, 0.326, 0.56, wood)
    B.wood.box(-0.47, 0.493, -1.27, 0.734, 0.078, 0.584, wood)
    for (const x of [-0.71, -0.23]) {
      B.gold.box(x, 0.34, -1.27, 0.045, 0.413, 0.597, edge)
      for (let j = 0; j < 5; j++) B.gold.egg(x, 0.549, -1.52 + j * 0.13, 0.009, 0.01, 0.009, 0xffe0a0)
    }
    B.gold.box(-0.47, 0.435, -0.968, 0.079, 0.121, 0.017, edge)
    // Brass corners, a hinged hasp, and paired rows of inlaid bone and ebony.
    for (const s of [-1, 1]) {
      B.gold.box(-0.47 + 0.333 * s, 0.489, -1.27, 0.024, 0.097, 0.6, edge)
      B.gold.box(-0.47, 0.538, -1.27 + 0.267 * s, 0.704, 0.009, 0.018, edge)
      B.gold.box(-0.47 + 0.291 * s, 0.342, -0.983, 0.017, 0.33, 0.017, edge)
      for (let j = 0; j < 3; j++)
        B.gold.egg(-0.47 + 0.291 * s, 0.224 + j * 0.11, -0.973, 0.007, 0.007, 0.006, 0xffdaa1)
      for (let j = 0; j < 15; j++) {
        const X = -0.47 + s * (0.061 + j * 0.018)
        B.plain.box(X, 0.491, -0.975, 0.011, 0.031, 0.01, j % 2 ? 0xffdfbb : 0x3f2114, [
          0,
          0,
          PI * 0.25,
        ])
      }
      for (let j = 0; j < 6; j++) {
        const z = -1.477 + j * 0.081
        B.gold.cyl(-0.47 + 0.332 * s, 0.545, z, 0.006, 0.006, 0.008, 0xfadd94, 10)
      }
    }
    B.gold.cyl(-0.47, 0.402, -0.948, 0.023, 0.023, 0.026, 0xf7c26a, 20, [PI / 2, 0, 0])
    B.plain.cyl(-0.47, 0.402, -0.934, 0.009, 0.009, 0.003, 0x2d211d, 16, [PI / 2, 0, 0])
    B.gold.add(
      new T.TorusGeometry(0.046, 0.007, 7, 30),
      -0.47,
      0.363,
      -0.931,
      1,
      1,
      1,
      edge,
      [-0.14, 0, 0],
    )
    // A loose study is weighed down by the rolls. An edge curls over the lid.
    const leaf = grid(14, 9, (u, t) => [
      -0.71 + u * 0.449,
      0.555 + 0.005 * sin(u * 5) + 0.011 * t - 0.044 * Math.pow(1 - t, 9),
      -1.005 - 0.346 * t,
      undefined,
      0.505 + 0.49 * u,
      0.505 + 0.49 * t,
    ])
    B.folios.add(leaf, 0, 0, 0, 1, 1, 1, 0xfff0d3, null, false)
    for (let j = 0; j < 3; j++) {
      const z = -1.28 - j * 0.109
      B.linen.cyl(-0.473, 0.61, z, 0.052, 0.052, 0.572, 0xffefcd, 16, [0, 0, PI / 2])
      B.linen.cyl(-0.43, 0.61, z, 0.054, 0.054, 0.017, red, 16, [0, 0, PI / 2])
      for (const side of [-1, 1]) {
        const x = -0.473 + side * (0.173 + 0.013 * cos(j))
        B.linen.cyl(x, 0.61, z, 0.054, 0.054, 0.026, j === 1 ? 0x133d50 : red, 24, [0, 0, PI / 2])
        B.linen.cyl(x, 0.61, z, 0.055, 0.055, 0.007, 0xf5bb6f, 24, [0, 0, PI / 2])
        B.linen.egg(x, 0.668, z, 0.016, 0.009, 0.009, hemp)
        for (const end of [-1, 1])
          B.linen.beam(v(x, 0.669, z), v(x + end * 0.041, 0.664, z + 0.014 * end), 0.003, hemp)
        for (const k of [0, 1, 2])
          B.plain.cyl(
            -0.473 + side * (0.283 + 0.002 * k),
            0.61,
            z,
            0.047 - 0.006 * k,
            0.047 - 0.006 * k,
            0.005,
            k % 2 ? hemp : 0xffebc9,
            20,
            [0, 0, PI / 2],
          )
      }
      B.plain.cyl(-0.18, 0.61, z, 0.022, 0.024, 0.006, 0x4a2215, 12, [0, 0, PI / 2])
    }
    B.carpet.face(
      v(-0.81, 0.146, 0.94),
      v(0.81, 0.146, 0.94),
      v(0.81, 0.146, -0.86),
      v(-0.81, 0.146, -0.86),
      0xffefdb,
      [0, 0, 1, 0, 1, 1, 0, 1],
    )
    parcel(B, 0.413, 0.148, -1.29, 0x238080, 0.86)
    parcel(B, 0.432, 0.47, -1.28, 0xd2762d, 0.81)
    // A length of chintz droops over the folded cotton. The cords indent the cloth.
    const pattern = (u, t) => {
      const s = (u - 0.5) * 0.813,
        f = Math.max(0, t - 0.6) / 0.4
      const drape = Math.sin(s * 51 + f * 3) * (0.005 + f * 0.01) + 0.011 * cos(s * 24 - t * 3)
      const cord = Math.exp(-Math.pow((Math.abs(s) - 0.148) * 53, 2))
      const pleat = f * 0.024 * sin(33 * s + f * 5)
      return [
        0.431 + s,
        0.804 + drape - 0.016 * cord - 0.341 * Math.pow(f, 1.39) + pleat,
        -1.546 + 0.501 * Math.min(1, t / 0.6) + 0.044 * sin(f * PI * 0.79) + 0.017 * f - 0.021 * cord,
        undefined,
        0.492 * u,
        0.495 * (1 - t),
      ]
    }
    B.birds.add(grid(64, 32, pattern), 0, 0, 0, 1, 1, 1, 0xffebc2, null, false)
    // Stitched hems ride the same folds as the velvet, even under the tie.
    for (const edge of [0, 0.935]) {
      const trim = grid(5, 34, (u, t) => {
        const [x, y, z] = pattern(edge + 0.065 * u, t)
        return [x, y + 0.003, z + 0.003, undefined, t * 2, u]
      })
      B.vine.add(trim, 0, 0, 0, 1, 1, 1, 0xffdc9c, null, false)
    }
    for (let j = 0; j < 34; j++) {
      const [x, y, z] = pattern(j / 33, 1)
      const end = v(x + 0.013 * sin(j * 31), y - 0.047 + 0.016 * cos(16 * j), z + 0.012)
      B.linen.beam(v(x, y, z), end, 0.0045, hemp, 0.002)
      B.linen.egg(end.x, end.y, end.z, 0.006, 0.008, 0.005, 0xe4a552)
    }
    for (const s of [-1, 1]) {
      const x = 0.431 + 0.148 * s
      for (let j = 0; j < 3; j++) {
        const X = x + j * 0.008
        rope(B.linen, v(X, 0.817, -1.521), v(X, 0.817, -1.032), 0.003, 0.005)
        B.linen.beam(v(X, 0.818, -1.032), v(X, 0.745, -0.993), 0.006, hemp)
        B.linen.beam(v(X, 0.745, -0.993), v(X, 0.216, -1.019), 0.006, hemp)
      }
    }
    for (let j = 0; j < 4; j++) {
      const end = v(-0.03, 0.855, -1.342 + j * 0.038)
      B.wood.beam(v(0.406, 0.863, -1.3 + j * 0.025), end, 0.009, wood, 0.013)
      B.gold.beam(end, v(-0.083, 0.854, end.z), 0.013, edge)
      for (let k = 0; k < 4; k++)
        B.linen.cyl(-0.047 + k * 0.013, 0.855, end.z, 0.014, 0.014, 0.006, k % 2 ? red : hemp, 12, [
          0,
          0,
          PI / 2,
        ])
      B.linen.cyl(0.256, 0.86, end.z + (0.042 - 0.013 * j), 0.012, 0.012, 0.037, red, 12, [
        0,
        0,
        PI / 2,
      ])
      B.plain.beam(v(-0.083, 0.854, end.z), v(-0.125, 0.862, end.z), 0.014, 0x482214, 0.001)
    }
    B.linen.beam(v(0.03, 0.67, -3.91), v(0.02, 1.32, -3.91), 0.025, hemp)
    B.gold.egg(0.025, 1.35, -3.91, 0.043, 0.079, 0.043, edge)
  }
}
export function waterfront({ scene, b, start, prop, world, clocks, block, shade, tent }) {
  const boats = (world.boats = []),
    oars = [],
    r = dice(2200)
  // Offset supply launches leave the centre channel open for the player.
  for (const [i, [x, z, angle]] of [
    [0, 71, 0],
    [-6, 57, 0.31],
    [7.8, 56.25, 0.38],
    [-14.28, 54.65, 1.57],
    [17.12, 55.86, -0.36],
    [-26, 58.14, -0.47],
    [31, 56.6, 0.92],
    [-24, 73, 1.57],
    [24, 77, -1.57],
  ].entries()) {
    const g = at(scene, x, 0, z, angle),
      B = start(g)
    boats.push(g)
    hull(B, !i, i)
    if (!i) {
      prop('brass', -0.42, 0.181, -2.396, 0.387, g)
      for (const s of [-1, 1]) {
        const pivot = at(g, s * 0.986, 0.477, 0.13)
        const blade = start(pivot)
        blade.wood.cyl(0.416, 0, 0, 0.04, 0.041, 2.31, wood, 12, [0, 0, PI / 2])
        blade.wood.egg(1.41, 0, 0, 0.452, 0.028, 0.176, wood, null, 14)
        for (let k = 0; k < 12; k++)
          blade.linen.cyl(-0.738 + k * 0.023, 0, 0, 0.045, 0.045, 0.022, hemp, 8, [0, 0, PI / 2])
        B.gold.cyl(s * 1.083, 0.414, 0.13, 0.063, 0.04, 0.195, edge)
        B.gold.add(new T.TorusGeometry(0.093, 0.018, 7, 15), s * 1.07, 0.49, 0.13, 1, 1, 1, edge, [
          0,
          PI * 0.5,
          0,
        ])
        oars.push({ pivot, s })
      }
      continue
    }
    if (i % 3 !== 0) {
      const dye = [0, 0xd39b40, 0x366671, red, 0xb94625, 0xeec57c, red, 0xd5904b, 0xf5d89f][i]
      for (const s of [-1, 1])
        for (const side of [-1, 1]) {
          const x = s * 0.91,
            z = side * 1.92
          B.wood.cyl(x, 1.44, z, 0.046, 0.033, 2.64, wood, 9)
          B.gold.egg(x, 2.81, z, 0.066, 0.113, 0.066, edge)
          rope(B.linen, v(x, 2.62, z), v(0, 1.02, side * 4), 0.14)
          if (side === 1) B.wood.beam(v(x, 2.59, z), v(x, 2.49, -z), 0.025, wood)
          for (let k = 0; k < 5; k++) B.linen.cyl(x, 2.45 + k * 0.027, z, 0.053, 0.053, 0.021, hemp, 9)
        }
      tent(g, 0, 2.62, 0, 2.23, 4.23, 0.088, dye)
      for (const s of [-1, 1]) {
        for (let k = 0; k < 14; k++) {
          const y = 2.55 - 0.27 * sin((k * PI) / 13) + s * 0.042
          B.linen.egg(-1.014 + 0.156 * k, y, s * 2.106, 0.102, 0.149, 0.018, dye)
          B.gold.egg(-1.014 + 0.156 * k, y - 0.151, s * 2.106, 0.018, 0.043, 0.018, edge)
        }
      }
    }
    if (i < 6) {
      prop('wicker', 0.09, 0.184, 2.49, 0.61, g)
      prop('brass', -0.27, 0.14, -1.76, 0.38, g)
      coil(B, -0.31, 0.17, 1.8, 0.12, 5)
    }
    if (i !== 1) {
      for (let j = 0; j < 7; j++) {
        const y = 0.141 + Math.floor(j / 3) * 0.418
        parcel(
          B,
          -0.21 + 0.12 * Math.floor(j / 3),
          y,
          (j % 3) * 0.81 - 1.03,
          [0xe8c18e, 0xb25939, 0xb6a57d, 0x245779][(i + j) % 4],
          1.12,
        )
      }
    }
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 4; j++)
      b.slab.box(24.91 * s, -0.272 - 0.194 * j, 50.94 + 0.364 * j, 45.2, 0.47, 0.482, 0xffc593)
    for (let i = 0; i < 11; i++) {
      const x = s * (2.43 + i * 3.48)
      b.wood.cyl(x, -0.082, 51.23, 0.15, 0.122, 1.69, wood, 12)
      for (let k = 0; k < 7; k++) b.linen.cyl(x, 0.31 + k * 0.044, 51.23, 0.15, 0.15, 0.039, hemp, 12)
      b.gold.cyl(x, 0.772, 51.23, 0.132, 0.12, 0.069, edge, 14)
      if (i % 3 !== 1 && i > 3)
        rope(b.linen, v(x, 0.54, 51.23), v(x - 3.48 * s, 0.54, 51.23), 0.32, 0.032)
      if (i < 3) coil(b, x - 0.47 * s, 0.029, 50.42, 0.174, 7)
    }
    for (let i = 0; i < 18; i++) {
      const x = s * (10.8 + r() * 26),
        z = 49.1 + r() * 1.29
      if (i % 3 === 0) {
        prop(i % 2 ? 'brass' : 'wicker', x, 0.015, z, 0.38 + r() * 0.3)
      } else {
        parcel(b, x, 0, z, [0x966341, 0x988c65, 0xe19346, 0xc7c4a0][i % 4])
        block(x, z, 0.94, 0.55)
        if (i % 2) parcel(b, x + 0.06, 0.38, z, 0x9d4734, 0.87)
      }
      shade(x, z, 0.98, 0.73, 0.59, 0.25)
    }
    const x = s * 2.3
    b.wood.cyl(x, 2.63, 50.92, 0.07, 0.038, 5.43, wood, 9)
    b.gold.cyl(x, 5.274, 50.92, 0.057, 0.083, 0.35, edge, 10)
    b.gold.egg(x, 5.543, 50.92, 0.073, 0.118, 0.073, edge)
    rope(b.linen, v(x, 4.89, 50.92), v(x + 0.92 * s, 0.55, 50.42), 0.185)
  }
  // Undulating strips of cotton are pinned along the staff.
  const flags = []
  for (const [x, y, z, d, shade] of [
    [2.3, 5.09, 50.92, 1.62, red],
    [-2.3, 5.09, 50.92, 1.62, red],
    [0.02, 1.308, -3.91, 0.52, 0xc93414],
  ]) {
    const b = grid(42, 16, (u, t) => [
      u * d,
      -t * d * 0.49,
      0,
      col(t === 0 || t === 1 || u < 0.04 || u > 0.94 ? 0xffc252 : shade),
      u,
      t,
    ])
    const obj = new T.Mesh(
      b,
      new T.MeshStandardMaterial({ map: world.linen, side: T.DoubleSide, vertexColors: true }),
    )
    obj.position.set(x, y, z)
    obj.castShadow = true
    ;(z < 0 ? boats[0] : scene).add(obj)
    flags.push({ d, b, obj })
  }
  const wakeMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { t: { value: 0 }, speed: { value: 0 } },
    vertexShader: `varying vec2 q; void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float speed,t; varying vec2 q;
   float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
   void main(){
    float a=q.y-.08*sin(31.*q.x-6.*t)-.05*cos(75.*q.x-12.*t);
    float ripples=sin(a*27.+q.x*14.+2.*t);
    float f=hash(floor(vec2(q.x*252.-t*42.,q.y*36.)));
    float alpha=exp(-5.*abs(a-.25))*(.2+.62*f+.32*ripples);
    gl_FragColor=vec4(.78,.94,.91,clamp(alpha,0.,1.)*speed*smoothstep(0.,.09,q.x)*(1.-smoothstep(.37,1.,q.x))*sin(3.14159*q.y));
   }`,
  })
  const wakes = []
  for (const s of [-1, 1]) {
    const g = grid(32, 3, (u, w) => [
      s * (0.035 + 2.41 * (1 - Math.exp(-3.71 * u)) + w * (0.41 + u * 2)),
      0,
      u * 12 - 3.93,
      undefined,
      u,
      w,
    ])
    const obj = new T.Mesh(g, wakeMat)
    scene.add(obj)
    wakes.push(obj)
  }
  clocks.push((t, dt, cam) => {
    boats.forEach((o, i) => {
      o.rotation.z = 0.014 * sin(0.94 * t + i)
      o.rotation.x = 0.004 * cos(0.82 * t + i)
      o.position.y = 0.042 * sin(1.39 * t + i)
      if (i >= 7) o.position.x = (i === 7 ? -1 : 1) * (28 - 8.4 * sin(t * 0.17))
    })
    const boat = boats[0],
      speed = world.journey >= 1 || world.preview ? 0 : clamp(0.32 + (world.pull || 0) * 0.95)
    const a = world.stroke || 0
    for (const { pivot, s } of oars) {
      pivot.rotation.set(0, (s < 0 ? PI : 0) - s * 0.43 * sin(a), -0.41 - 0.255 * cos(a), 'YXZ')
    }
    wakeMat.uniforms.t.value = t
    wakeMat.uniforms.speed.value = speed
    for (const w of wakes) {
      w.visible = speed > 0
      w.position.set(boat.position.x, -0.474, boat.position.z)
    }
    for (const { b, d } of flags) {
      const p = b.attributes.position
      for (let j = 0; j < p.count; j++) {
        const u = (j % 27) / 26,
          l = ((j / 27) | 0) / 8,
          a = 8 * u - 4.6 * t + d
        p.setXYZ(
          j,
          d * u * 0.83,
          d * (-0.45 * l - 0.11 * u + 0.069 * u * sin(a + 1.51 * l)),
          d * u * (0.19 * sin(a) + 0.069 * cos(2.36 * a + l)),
        )
      }
      p.needsUpdate = true
      b.computeVertexNormals()
    }
  })
}
