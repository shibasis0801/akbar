import { v, PI, TAU, cos, sin, col, grid, dice } from './geometry.js'

const brass = 0xe8ae4c,
  wood = 0xd09765,
  gilt = 0xffdc91,
  ink = 0x1d1619,
  ivory = 0xffe8bc
const dye = [0x1f557e, 0xa12114, 0xe39021, 0x288476, 0x7c2641, 0x594990, 0xede4ba]
const ground = [0xdb4020, 0xf8a62c, 0x999652, 0xb46432]
const swatch = ['madder', 'indigo', 'palmette', 'birds']

export function contact(b, x, y, z, w, d = w) {
  b.contact.face(
    v(x - w, y, z + d),
    v(x + w, y, z + d),
    v(x + w, y, z - d),
    v(x - w, y, z - d),
    0xffffff,
    [0, 0, 1, 0, 1, 1, 0, 1],
  )
}
function pot(b, x, y, z, r, tone) {
  contact(b, x, y + 0.001, z, r * 1.22)
  b.gold.cyl(x, y + 0.33 * r, z, 0.69 * r, 0.94 * r, 0.65 * r, brass, 20)
  b.gold.cyl(x, y + 0.69 * r, z, 0.89 * r, r, 0.082 * r, gilt, 24)
  b.plain.cyl(x, y + 0.734 * r, z, 0.867 * r, 0.889 * r, 0.025 * r, tone, 24)
  b.gold.cyl(x, y + 0.15 * r, z, 0.812 * r, 0.812 * r, 0.067 * r, 0x995127, 20)
}

function quill(b, x, y, z, angle, length, paint) {
  const p = (u) => v(x + length * u * sin(angle), y + 0.008 * u, z + length * u * cos(angle))
  b.wood.beam(p(0), p(0.78), 0.008, 0xffcf83, 0.011, 9)
  b.gold.beam(p(0.76), p(0.9), 0.012, brass, 0.01, 10)
  b.plain.beam(p(0.9), p(1), 0.011, paint, 0.0005, 8)
  for (let i = 0; i < 3; i++) b.plain.beam(p(0.63 + 0.036 * i), p(0.65 + 0.036 * i), 0.011, ink)
}

function scroll(b, x, y, z, r, hue) {
  const roll = [0, 0, PI / 2]
  b.linen.cyl(x, y, z, r, r, 0.445, ivory, 22, roll)
  for (const side of [-1, 1]) {
    b.wood.cyl(x + side * 0.229, y, z, r * 0.41, r * 0.42, 0.038, wood, 16, roll)
    b.gold.cyl(x + side * 0.249, y, z, r * 0.45, r * 0.45, 0.007, brass, 16, roll)
    b.linen.cyl(x + side * 0.118, y, z, r + 0.002, r + 0.002, 0.026, hue, 20, roll)
    b.linen.cyl(x + side * 0.118, y, z, r + 0.003, r + 0.003, 0.006, gilt, 20, roll)
  }
}

export function paintingRoom(b) {
  // A double leaf lies open. The paper bends down to a stitched gutter.
  const x = 14.724,
    z = 25.57,
    y = 0.852
  b.wood.box(x, y + 0.016, z, 0.626, 0.03, 0.858, 0x843627)
  b.linen.box(x, y + 0.038, z, 0.609, 0.026, 0.841, ivory)
  for (const s of [-1, 1]) {
    const page = grid(18, 6, (u, t) => [
      s * (0.002 + 0.296 * u),
      0.054 + 0.027 * sin(u * PI) + 0.005 * sin(t * PI + u * 4),
      (0.5 - t) * 0.811,
      undefined,
      0.5 + s * 0.496 * u,
      0.003 + 0.494 * t,
    ])
    b.folios.add(page, x, y, z, 1, 1, 1, 0xfffbf0, null, false)
    for (let k = 0; k < 3; k++)
      b.linen.box(x + s * 0.304, y + 0.029 + 0.008 * k, z, 0.003, 0.002, 0.84, k % 2 ? wood : ivory)
  }
  // Pigments washed out on shells, sticks of charcoal, turned handles and
  // folded proof sheets sit between the laid-out works and the reader.
  for (const side of [-1, 1]) {
    const Z = 23.5 + side * 2
    for (let j = 0; j < 5; j++) {
      const X = 11.98 + j * 0.715
      if (side > 0 && j >= 2) continue
      for (const edge of [-1, 1]) {
        b.gold.box(X + 0.272 * edge, 0.869, Z, 0.004, 0.004, 0.795, brass)
        b.gold.box(X, 0.869, Z + 0.397 * edge, 0.549, 0.004, 0.004, brass)
      }
      for (let k = 0; k < 2; k++)
        quill(
          b,
          X + 0.315 + k * 0.032,
          0.863,
          Z + 0.234 * side,
          side === 1 ? PI - 0.03 : 0.02,
          0.312 + 0.04 * k,
          dye[(j + k) % 6],
        )
    }
    for (let j = 0; j < 6; j++) {
      const X = 11.77 + j * 0.199
      pot(b, X, 0.852, Z + side * 0.477, 0.083, dye[j])
    }
    for (let j = 0; j < 3; j++) scroll(b, 15.861, 0.907, Z - side * (0.24 + 0.116 * j), 0.053, dye[j])
    for (let j = 0; j < 5; j++) {
      const h = 1.105 + 0.084 * (j % 2)
      const X = 15.48 + j * 0.201
      b.wood.beam(v(X, 0.96, Z), v(X - 0.078, h + 0.086, Z + 0.024), 0.007, wood)
      b.plain.beam(
        v(X - 0.078, h + 0.086, Z + 0.024),
        v(X - 0.095, h + 0.149, Z + 0.03),
        0.009,
        ink,
        0.001,
      )
    }
  }
  // A pair of miniature studies can be examined in raking light on the table.
  for (let i = 0; i < 2; i++) {
    const X = 11.98 + i * 0.715,
      Z = 25.5
    const l = 0.003 + i * 0.5,
      r = l + 0.494
    b.folios.face(
      v(X - 0.232, 0.872, Z + 0.377),
      v(X + 0.232, 0.872, Z + 0.377),
      v(X + 0.232, 0.872, Z - 0.377),
      v(X - 0.232, 0.872, Z - 0.377),
      0xfff5e5,
      [l, 0.503, r, 0.503, r, 0.997, l, 0.997],
    )
  }
}

export function printShop(b, x, z) {
  // Leave the stamp's full travel clear across all three impressions.
  for (const side of [-1, 1]) {
    const X = x + side * 0.311
    b.madder.face(
      v(X - 0.042, 0.912, z + 0.897),
      v(X + 0.042, 0.912, z + 0.897),
      v(X + 0.042, 0.912, z - 0.897),
      v(X - 0.042, 0.912, z - 0.897),
      0xfffcf2,
      [0.41, 0, 0.601, 0, 0.601, 3, 0.41, 3],
    )
    for (let j = 0; j < 37; j++) {
      b.linen.box(
        x + (j - 18) * 0.018,
        0.882,
        z + 0.932 * side,
        0.008,
        0.009,
        0.104 + 0.016 * sin(j * 2),
        ivory,
      )
    }
    for (let i = 0; i < 3; i++) {
      const X = x + 0.478 * side,
        Z = z - 1.515 + i * 0.157
      contact(b, X, 0.798, Z, 0.09)
      b.wood.cyl(X, 0.94, Z, 0.019, 0.019, 0.286, wood, 10)
      b.linen.cyl(X, 0.919, Z, 0.064, 0.062, 0.185, dye[(i + (side > 0 ? 0 : 3)) % 6], 16)
      for (let j = 0; j < 2; j++) b.wood.cyl(X, 0.824 + 0.198 * j, Z, 0.072, 0.072, 0.023, wood, 16)
      for (let j = 0; j < 12; j++)
        b.linen.cyl(
          X,
          0.839 + 0.014 * j,
          Z,
          0.065,
          0.066,
          0.005,
          col(dye[(i + (side > 0 ? 0 : 3)) % 6], 0.69 + 0.42 * cos(j)),
          12,
        )
    }
  }
  for (let j = 0; j < 3; j++) {
    const X = x - 0.248 + j * 0.253,
      Z = z - 1.275
    pot(b, X, 0.797, Z, 0.116, dye[j])
    b.wood.beam(v(X, 0.878, Z), v(X + 0.084, 0.996, Z - 0.057), 0.013, wood, 0.009)
    b.plain.egg(X - 0.035, 0.89, Z, 0.036, 0.008, 0.016, col(dye[j], 1.32))
  }
  for (let j = 0; j < 3; j++) {
    const X = x - 0.4 + 0.39 * j,
      Z = z + 1.543
    b.wood.box(X, 0.838, Z, 0.348, 0.081, 0.293, wood)
    b[swatch[j]].face(
      v(X - 0.16, 0.88, Z + 0.135),
      v(X + 0.16, 0.88, Z + 0.135),
      v(X + 0.16, 0.88, Z - 0.135),
      v(X - 0.16, 0.88, Z - 0.135),
      0xfff6d8,
      [0, 0, 0.5, 0, 0.5, 0.5, 0, 0.5],
    )
    for (const s of [-1, 1]) b.gold.egg(X + 0.158 * s, 0.881, Z + 0.13, 0.009, 0.004, 0.009, brass)
  }
  for (let j = 0; j < 3; j++) quill(b, x - 0.515 + j * 0.046, 0.807, z + 1.269, PI, 0.302, dye[j])
}

function spice(b, x, z, j, r) {
  const c = ground[j]
  pot(b, x, 0.8, z, 0.364, c)
  // Radial ridges from a scoop and an off-axis peak, with loose seeds.
  const height = [0.207, 0.242, 0.171, 0.209][j]
  const relief = (a, t) => {
    const cuts = 0.022 * sin(4 * a + j) + 0.013 * sin(t * 16 + 8 * a + j)
    const grain = 0.006 * cos(31 * t - 15 * a) + 0.005 * sin(13 * a + 51 * t)
    return height * (1 - t) + (cuts + grain) * sin(PI * t)
  }
  // Project the fine granular surface across the whole scoop. A radial UV
  // would pinch into a visible seam at the peak.
  const mound = grid(48, 18, (u, t) => {
    const a = TAU * u,
      d = 0.324 * t,
      X = cos(a) * d - 0.063 * (1 - t),
      Z = sin(a) * d
    return [X, relief(a, t), Z, undefined, X + j * 0.18, Z]
  })
  b.plaster.add(mound, x, 1.069, z, 1, 1, 1, col(c, 1.88), null, false, 1.14, 1.14)
  for (let i = 0; i < 80; i++) {
    const a = i * 2.4,
      t = Math.sqrt(r()) * 0.97,
      d = t * 0.324,
      size = 0.002 + 0.005 * r(),
      tone = col(c, 0.38 + 1.17 * r())
    b.plain.egg(
      x + cos(a) * d - 0.063 * (1 - t),
      1.07 + relief(a, t),
      z + sin(a) * d,
      size,
      size * 0.84,
      size * (j === 2 ? 2.1 : 1.28),
      tone,
      [0, a * 2.1, 0.3],
      5,
    )
  }
  for (let k = 0; k < 26; k++) {
    const X = x - 0.397 - 0.138 * r(),
      Z = z + r() * 0.493 - 0.25
    if (j === 1) {
      // Loose curled saffron threads and a shallow tasting spoon.
      const bend = v(X + 0.009, 0.804, Z + 0.014)
      b.linen.beam(v(X, 0.799, Z), bend, 0.002, 0xb51f0b, 0.002, 4)
      b.linen.beam(bend, v(X + 0.006, 0.799, Z + 0.036), 0.002, 0xed4914, 0.003, 4)
    } else {
      b.plain.egg(X, 0.803, Z, 0.006, 0.006, 0.011, col(c, 0.45 + 0.76 * r()), [0, k, 0], 6)
    }
  }
  if (j === 1 || j === 3) {
    b.wood.egg(x + 0.117, 1.159, z, 0.105, 0.038, 0.066, wood, [0, 0, -0.25], 12)
    b.wood.beam(v(x + 0.135, 1.174, z), v(x + 0.4, 1.334, z + 0.062), 0.022, wood, 0.032)
  }
}

function jeweller(b, x, z, j) {
  const y = 0.842
  b.wood.box(x, 0.82, z, 1.02, 0.052, 0.764, wood)
  b[['indigo', 'vine', 'palmette', 'birds'][j]].face(
    v(x - 0.51, y + 0.006, z + 0.38),
    v(x + 0.51, y + 0.006, z + 0.38),
    v(x + 0.51, y + 0.006, z - 0.38),
    v(x - 0.51, y + 0.006, z - 0.38),
    0xfff1dd,
    [0, 0, 1, 0, 1, 0.82, 0, 0.82],
  )
  for (const s of [-1, 1]) {
    b.wood.box(x + 0.5 * s, 0.873, z, 0.035, 0.085, 0.78, wood)
    b.wood.box(x, 0.873, z + s * 0.374, 1.02, 0.085, 0.024, wood)
    b.gold.box(x, 0.919, z + s * 0.374, 1.02, 0.006, 0.026, brass)
    b.gold.box(x + 0.5 * s, 0.919, z, 0.033, 0.006, 0.78, brass)
  }
  // Nested strings, centre pendants and drop pearls.
  for (let strand = 0; strand < 3; strand++) {
    const n = 44 + strand * 8
    const color = [ivory, 0x228773, 0xac2c1b, 0x1b516f][(strand + j) % 4]
    for (let k = 0; k < n; k++) {
      const a = (TAU * k) / n
      const offset = 0.016 * sin(a * (3 + j) + strand) + 0.012 * cos(a * 5 + j)
      const X = x + (0.22 + strand * 0.086 + offset) * sin(a),
        Z = z + (0.142 + strand * 0.073 + offset) * cos(a)
      const radius = k % 6 ? 0.016 : 0.019
      contact(b, X, 0.849, Z, radius * 1.72)
      const B = k % 6 && color !== ivory ? b.plain : b.gold
      B.egg(X, 0.865, Z, radius, 0.017, radius, k % 6 ? color : gilt, null, 6)
    }
  }
  contact(b, x, 0.849, z, 0.177)
  const sides = [12, 8, 12, 6][j],
    petals = [8, 4, 10, 6][j]
  const stone = [0x266ab8, 0x0d9160, 0xbd2133, 0xff9736][j]
  b.gold.cyl(x, 0.868, z, 0.107, 0.11, 0.033, brass, sides)
  b.gold.cyl(x, 0.886, z, 0.104, 0.1, 0.007, 0x541720, sides)
  b.gold.cyl(x, 0.896, z, 0.061, 0.055, 0.022, gilt, sides)
  if (j % 2) {
    b.gold.cyl(x, 0.916, z, 0.055, 0.037, 0.024, stone, sides / 2)
  } else {
    b.gold.egg(x, 0.904, z, 0.051, 0.032, 0.051, stone, null, 16)
  }
  for (let k = 0; k < petals; k++) {
    const a = (TAU * k) / petals
    b.gold.egg(x + 0.081 * sin(a), 0.895, z + 0.081 * cos(a), 0.019, 0.009, 0.037, gilt, [0, a, 0], 8)
    b.plain.egg(x + 0.081 * sin(a), 0.901, z + 0.081 * cos(a), 0.013, 0.009, 0.028, ivory, [0, a, 0], 8)
    const mid = a + PI / petals
    b.gold.egg(x + 0.1 * sin(mid), 0.898, z + 0.1 * cos(mid), 0.011, 0.011, 0.011, stone, null, 7)
  }
}

export function wares(b, x, z, side, i) {
  const r = dice(478 + i)
  for (let j = 0; j < 4; j++) {
    const Z = z + j * 0.85 - 1.275
    if (side === 1) spice(b, x, Z, j, r)
    else jeweller(b, x, Z, j)
  }
}

// Festoon poles face the lane. Patterned hems follow each awning's actual sag.
export function valance(b, x, z, side, index) {
  const X = x - side * 1.965
  const point = (t) =>
    v(
      X,
      2.96 +
        0.17 * t -
        0.16 * sin(PI * t) +
        0.037 * sin((side > 0 ? 0 : 1) * 41 + t) -
        0.017 * cos(t * 38 + (side > 0 ? 0 : 23)),
      z + (t - 0.5) * 4.12,
    )
  const h = index % 2 ? 0.166 : 0.196
  for (let j = 0; j < 36; j++) {
    const a = point(j / 36),
      c = point((j + 1) / 36)
    const L = a.clone().add(v(-side * 0.021, -h - 0.028 * sin((PI * j) / 3), 0)),
      R = c.clone().add(v(-side * 0.021, -h - 0.028 * sin((PI * (j + 1)) / 3), 0))
    b.vine.face(L, R, c, a, 0xffebc8, [j / 12, 0, (j + 1) / 12, 0, (j + 1) / 12, 1, j / 12, 1])
    b.linen.beam(L, R, 0.008, ivory)
    if (j % 3 === 0) {
      const end = L.clone().add(v(-0.021 * side, -0.09, 0))
      b.linen.beam(L, end, 0.006, ivory)
      b.gold.egg(end.x, end.y, end.z, 0.02, 0.027, 0.02, brass)
      b.linen.cyl(end.x, end.y - 0.069, end.z, 0.033, 0.011, 0.093, dye[(j + index) % 5], 9)
    }
  }
  for (const s of [-1, 1]) {
    const X = x - 1.86 * side,
      Z = z + s * 1.9776
    for (const y of [0.16, 2.53, 3.116]) {
      b.gold.cyl(X, y, Z, 0.064, 0.064, 0.086, brass, 12)
      for (const u of [-1, 1]) b.linen.cyl(X, y + u * 0.047, Z, 0.069, 0.069, 0.018, ivory, 12)
    }
  }
}
