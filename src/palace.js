import { PI, sin, cos, dice, col, v } from './geometry.js'
import { ceiling } from './stonework.js'

const red = 0xffb79c,
  ochre = 0xd18e73,
  buff = 0xffdeac,
  tile = 0xfec7a0
const east = PI / 2,
  cx = -50,
  cz = 28

// Khaprel pavilions. Each pitched plane has stone ribs, a projecting drip
// edge and individual blue glazed courses. The narrow joints expose the bed.
function roof(b, z, r) {
  const hues = [0x248caa, 0x2876a3, 0x318eab, 0x296e9e, 0x37a4be, 0x357e9c]
  for (const s of [-1, 1]) {
    const edge = (x, t, lift = 0) => v(x, 8.43 - 1.81 * t + lift, z + s * 2.71 * t)
    const panel = (batch, x, xx, t, tt, h, c) => {
      const corners = [edge(x, t, h), edge(x, tt, h), edge(xx, tt, h), edge(xx, t, h)]
      if (s < 0) corners.reverse()
      batch.face(...corners, c, [0, 0, 0, 1, 1, 1, 1, 0])
    }
    panel(b.slab, cx - 5.4, cx + 5.4, 0, 1, 0, 0x743d30)
    for (let j = 0; j < 8; j++) {
      const x = cx - 5.4 + j * 1.35
      // Approximate 19.05 × 8.90 cm khaprel tiles, six across between ribs.
      for (let k = 0; k < 35; k++)
        for (let i = 0; i < 6; i++) {
          const start = x + 0.09 + i * 0.196
          panel(
            b.gold,
            start,
            start + 0.1905,
            k / 35,
            (k + 0.956) / 35,
            0.024 + 0.002 * r(),
            col(hues[Math.floor(r() * hues.length)], 1.44),
          )
        }
    }
    for (let j = 0; j <= 8; j++) {
      const x = cx - 5.4 + j * 1.35
      b.slab.beam(edge(x, 0, 0.072), edge(x, 1.02, 0.072), 0.095, tile, 0.079, 8)
      b.slab.egg(x, 6.67, z + s * 2.754, 0.12, 0.12, 0.124, ochre)
    }
    b.slab.box(cx, 6.59, z + s * 2.664, 10.97, 0.172, 0.197, buff)
    // Close the gables at the ends of the ridge.
    const end = cx + s * 4.79
    b.slab.face(
      v(end, 6.58, z - 2.67),
      v(end, 6.58, z + 2.67),
      v(end, 8.42, z + 0.008),
      v(end, 8.42, z - 0.008),
      red,
      [0, 0, 1.3, 0, 0.66, 0.6, 0.64, 0.6],
    )
  }
  b.slab.box(cx, 8.526, z, 11.06, 0.2, 0.272, tile)
  for (const side of [-1, 1]) b.gold.egg(cx + side * 5.44, 8.711, z, 0.11, 0.2, 0.11, 0xdfa34b)
}

function torana(b, x, z, w, h) {
  for (const s of [-1, 1]) {
    b.slab.box(x, h * 0.5, z + s * w * 0.5, 0.19, h, 0.166, buff)
    for (const k of [0.31, h - 0.37]) {
      b.slab.box(x, k, z + s * w * 0.5, 0.31, 0.148, 0.317, red)
      b.slab.box(x, k + 0.097, z + s * w * 0.5, 0.333, 0.052, 0.374, buff)
    }
    const p = (t) => v(x, h - 0.47 + 0.5 * t + 0.107 * sin(t * PI * 2), z + s * w * 0.5 * (1 - t))
    for (let j = 0; j < 14; j++) b.slab.beam(p(j / 14), p((j + 1) / 14), 0.074, tile)
    for (let j = 0; j < 5; j++) {
      const a = p((j + 0.5) / 5)
      b.slab.cyl(x, a.y - 0.12, a.z, 0.026, 0.072, 0.164, buff, 8)
    }
  }
  b.slab.box(x, h + 0.143, z, 0.342, 0.228, w + 0.601, tile)
  b.slab.box(x, h + 0.285, z, 0.461, 0.091, w + 0.671, buff)
  b.slab.egg(x + 0.113, h, z, 0.094, 0.164, 0.163, red)
}

export function palace({
  b,
  scene,
  block,
  shade,
  wall,
  pad,
  cut,
  pillar,
  arch,
  kiosk,
  eave,
  dome,
  panel,
  band,
  rug,
  bracket,
  prop,
}) {
  const r = dice(1582)
  // Single eastern portal. The screen directly behind it breaks the sightline.
  wall(-62, cz, 0.52, 4.9, 22.44)
  for (const s of [-1, 1]) {
    wall(cx, cz + 11 * s, 24, 4.84, 0.48)
    wall(-38, cz + s * 6.14, 0.57, 4.82, 9.72)
    wall(-37.79, cz + s * 2.55, 1.014, 6.31, 2.54, { material: 'slab' })
    pillar(-37.242, cz + s * 1.312, 0, 3.54, 0.847)
    const Z = cz + s * 2.597
    band(-37.271, 1.06, Z, 1.624, 0.292, 1, east)
    panel(-37.271, 2.234, Z, 1.467, 1.837, 'jali', east, 0x764932)
    cut(-37.095, 4.089, Z, 1.11, 0.194, 1.99, buff)
    for (const d of [-1, 1]) {
      bracket(-37.24, 3.988, Z + d * 0.47, 0.877, 0)
      pillar(-36.699, Z + d * 0.734, 4.18, 1.57, 0.432, false)
    }
    b.slab.box(-37.066, 5.776, Z, 1.44, 0.163, 2.156, tile)
    panel(-36.675, 4.532, Z, 1.54, 0.58, 'jali', east)
    kiosk(-37.824, 6.42, Z, 0.616)
    for (let j = 0; j < 5; j++) {
      const y = cz + s * (4.19 + 1.41 * j)
      band(-37.704, 2.71, y, 1.405, 0.36, 1, east)
    }
  }
  arch(-37.756, cz, 0, 2.57, 3.88, 1.11, east)
  wall(-37.756, cz, 1.11, 2.48, 2.59, { y: 3.87, collision: false, material: 'slab' })
  for (let j = -2; j <= 2; j++) {
    const Z = cz + j * 0.61
    b.slab.box(-37.167, 4.817, Z, 0.153, 1.41, 0.527, ochre)
    panel(-37.081, 4.82, Z, 0.363, 1.107, 'jali', east)
    arch(-37.037, Z, 5.063, 0.424, 0.472, 0.095, east, buff)
  }
  eave(-37.725, cz, 6.02, 1.78, 7.756, 0.46)
  wall(-40.24, cz, 0.284, 3.76, 3.79, { material: 'slab' })
  for (const s of [-1, 1]) {
    panel(-40.089, 1.824, cz + s * 0.82, 1.043, 2.46, 'jali', east)
    band(-40.386, 2.697, cz + s * 0.872, 1.59, 0.44, 1, -east)
    torana(b, -40.016, cz + s * 0.823, 1.33, 3.17)
  }

  // The inner ring is 15.8 by 14.2 game metres. The western hall has five
  // intercolumniations, the middle one opening onto its own low platform.
  for (const s of [-1, 1]) {
    const x = cx + s * 9.96,
      z = cz + s * 9.04
    eave(x, cz, 3.76, 4.09, 14.37, 0.53)
    eave(cx, z, 3.76, 23.99, 3.797, 0.57)
    shade(x, cz, 4.05, 14.26, 0.49, 1.9)
    shade(cx, z, 23.974, 3.83, 0.374, 1.746)
    for (let j = -2; j <= 2; j++) {
      const X = cx + 3.95 * j
      pillar(X, cz + s * 7.11, 0, 3.77, 0.914)
      if (Math.abs(j) < 2) {
        const edge = cz + s * 10.736
        b.slab.box(X, 1.937, edge, 2.61, 2.74, 0.193, ochre)
        // Deep, shadowed recesses with a sill and carved surround.
        b.slab.box(X, 1.956, edge - s * 0.107, 2.19, 2.395, 0.031, 0x562c24)
        panel(X, 1.948, edge - s * 0.129, 2.177, 2.347, 'jali', s > 0 ? PI : 0, 0xffce9e)
        for (const side of [-1, 1]) {
          cut(X + side * 1.136, 1.949, edge - s * 0.132, 0.102, 2.497, 0.177, buff)
          cut(X, 1.949 + side * 1.232, edge - s * 0.135, 2.439, 0.105, 0.211, buff)
        }
        band(X, 0.484, edge - s * 0.122, 2.305, 0.224, 1, s > 0 ? PI : 0)
        band(X, 3.464, edge - s * 0.112, 2.741, 0.264, 3, s > 0 ? PI : 0)
      }
      if (Math.abs(j) < 2) pillar(X, cz + s * 7.11, 4.283, 2.354, 0.569, false)
      if (Math.abs(j) === 1) pillar(X, cz + s * 10.67, 4.277, 2.359, 0.56, false)
    }
    for (let j = 0; j < 6; j++) {
      const Z = cz + 2.844 * (j - 2.5)
      if (j !== 0 && j !== 5) pillar(cx + s * 7.9, Z, 0, 3.761, 0.921)
      pillar(cx + s * 7.9, Z, 4.272, 2.501, 0.56, false)
      if (j < 5) panel(cx + s * 7.882, 4.757, Z + 1.422, 2.739, 0.901, 'jali', east)
    }
    for (const k of [-1, 1]) {
      const X = cx + k * 9.926
      wall(X, z, 3.811, 2.382, 3.542, { y: 4.205, material: 'slab' })
      panel(X - k * 1.928, 5.474, z, 1.624, 1.584, 'jali', -k * east, 0x76331b)
      panel(X, 5.436, z - s * 1.786, 1.754, 1.464, 'jali', s > 0 ? PI : 0, 0x682a21)
      eave(X, z, 6.469, 3.736, 3.551, 0.31)
      dome(X, 6.957, z, 1.598, 0xffe1c0)
    }
    for (let j = -1; j <= 1; j++) {
      b.slab.box(cx + 3.94 * j, 4.42, cz + s * 7.126, 3.889, 0.282, 0.254, red)
      b.slab.box(cx + 3.94 * j, 6.45, cz + s * 7.126, 3.986, 0.296, 0.29, buff)
    }
    for (let k = -4; k < 4; k++) {
      panel(cx + (k + 0.5) * 1.202, 4.768, cz + s * 7.088, 1.2, 0.94, 'jali', s > 0 ? PI : 0)
      if (s < 0) panel(cx + (k + 0.5) * 1.202, 5.483, cz + s * 10.73, 1.2, 2.254, 'jali')
    }
    roof(b, z, r)
    eave(x, cz, 6.663, 4.035, 13.856, 0.372)
    for (let j = 0; j < 9; j++) {
      const Z = cz + (j - 4) * 1.52
      b.slab.box(cx + s * 7.886, 7.361, Z, 0.17, 0.47, 1.535, red)
      band(cx + s * 7.793, 7.381, Z, 1.531, 0.276, 2, -s * east)
    }
    // Small apartments opening off the west hall.
    const Z = cz + s * 4.424
    torana(b, -61.568, Z, 2.148, 2.868)
    panel(-61.719, 1.517, Z, 1.977, 2.553, 'madder', east)
    rug(-59.671, Z, 2.784, 2.378)
    b.wood.box(-61.205, 0.236, Z, 0.87, 0.42, 2.173, 0xce8352)
    b.linen.box(-61.195, 0.489, Z, 0.901, 0.119, 2.208, 0xac271f)
    for (const k of [-1, 1])
      b.indigo.cyl(-61.162, 0.701, Z + k * 0.825, 0.18, 0.18, 0.795, 0xffecce, 16, [0, 0, east])
    block(-61.205, Z, 0.918, 2.23)
    for (const k of [-1, 1]) {
      prop('brass', -61.409, 0.012, Z + k * 1.29, 0.408, scene, 0.4)
      band(-61.728, 3.372, Z + k * 0.889, 1.739, 0.32, 1, east)
    }
    rug(cx, cz + s * 9.034, 7.46, 2.351)
  }
  ceiling(b, -60, 28, 3.76, 4.077, 14.196, 2, 5)
  ceiling(b, -40, 28, 3.76, 4.01, 14.196, 2, 5)
  torana(b, -61.557, 28, 3.127, 3.279)
  pad(-60.941, 0, cz, 1.534, 3.321, 0.214, tile, 1)
  cut(-60.139, 0.082, cz, 0.42, 0.154, 3.451, buff)
  block(-60.877, cz, 1.89, 3.388)
  rug(-58.887, cz, 1.6, 2.24)

  // The courtyard reflector in light.js fits inside this stepped coping.
  block(cx, cz, 3.231, 3.231, 0.21)
  for (const s of [-1, 1]) {
    for (const [w, h, tint] of [
      [3.32, 0.126, ochre],
      [3.068, 0.183, tile],
      [2.927, 0.222, buff],
    ]) {
      b.slab.box(cx + s * (w / 2 - 0.081), h * 0.5, cz, 0.161, h, w, tint)
      b.slab.box(cx, h * 0.5, cz + s * (w / 2 - 0.081), w - 0.323, h, 0.161, tint)
    }
    for (let k = -6; k <= 6; k++) {
      const delta = k * 0.234
      b.slab.box(cx + s * 1.445, 0.225, cz + delta, 0.052, 0.006, 0.052, 0x762f1e, [0, PI / 4, 0])
      b.slab.box(cx + delta, 0.225, cz + s * 1.445, 0.052, 0.006, 0.052, 0x762f1e, [0, PI / 4, 0])
    }
  }
}
