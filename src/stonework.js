import { v, col, sin, cos, PI, TAU, grid } from './geometry.js'

// Relief is cut in the plane of each facade. The petals have a folded spine
// and bevelled edges, so the sun picks out a different part through the day.
const dark = 0x914934,
  red = 0xe38760,
  buff = 0xffdfae,
  warm = 0xffb577
function lotus(batch, x, y, z, r, count) {
  const at = (a, d, l) => v(x + r * d * cos(a), y + r * d * sin(a), z + r * l)
  const step = TAU / count
  for (let k = 0; k < count; k++) {
    const a = k * step
    for (const [inside, outside, h1, h2, color] of [
      [0.89, 1.08, 0.07, 0.012, dark],
      [0.92, 1.02, 0.16, 0.11, buff],
      [0.81, 0.92, 0.04, 0.16, red],
      [0.14, 0.81, 0.05, 0.04, dark],
      [0.07, 0.22, 0.29, 0.14, buff],
      [0, 0.08, 0.34, 0.29, warm],
    ]) {
      batch.face(
        at(a, outside, h2),
        at(a + step, outside, h2),
        at(a + step, inside, h1),
        at(a, inside, h1),
        color,
      )
    }
    const tip = at(a + 0.5 * step, 0.88, 0.09),
      root = at(a + 0.5 * step, 0.164, 0.136),
      mid = at(a + 0.5 * step, 0.565, 0.27)
    for (const s of [-1, 1]) {
      const edge = at(a + step * (0.5 + s * 0.46), 0.58, 0.087)
      batch.face(root, edge, tip, mid, s === 1 ? warm : red)
    }
  }
}

// Concentric borders follow the same cubic as the arch. The large portals
// also have a jointed soffit, visible from directly beneath the arch.
export function archivolt(b, x, y, z, yaw, depth, w, h, curve, sign) {
  const slab = b.slab.frame(x, y, z, yaw)
  const width = Math.min(0.27, w * 0.054)
  for (const f of [-1, 1]) {
    const front = f * depth * 0.5
    const point = (t, off, elevation) => {
      const p = curve.getPoint(t),
        d = curve.getTangent(t)
      return v(p.x + sign * d.y * off, p.y - sign * d.x * off, front + f * elevation)
    }
    const count = 20
    for (let j = 0; j < count; j++) {
      const t = j / count,
        u = (j + 1) / count
      for (const [inner, outer, lo, hi, c] of [
        [0.026, width * 0.4, 0.014, 0.024, dark],
        [width * 0.4, width * 0.78, 0.024, 0.034, j % 2 ? warm : buff],
        [width * 0.78, width, 0.034, 0.004, red],
      ]) {
        slab.face(point(t, inner, lo), point(u, inner, lo), point(u, outer, hi), point(t, outer, hi), c)
      }
      if (depth > 1 && f === 1) {
        const inset = (q, k) => point(q, -0.018, -k * depth)
        slab.face(
          inset(t, 0.032),
          inset(u, 0.032),
          inset(u, 0.968),
          inset(t, 0.968),
          j % 2 ? red : warm,
        )
        for (const band of [0.08, 0.86])
          b.carve
            .frame(x, y, z, yaw)
            .face(
              inset(t, band).add(v(-sign * 0.009, -0.009, 0)),
              inset(u, band).add(v(-sign * 0.009, -0.009, 0)),
              inset(u, band + 0.062).add(v(-sign * 0.009, -0.009, 0)),
              inset(t, band + 0.062).add(v(-sign * 0.009, -0.009, 0)),
              buff,
              [0, 0.002, 0.5, 0.002, 0.5, 0.247, 0, 0.247],
            )
      }
    }
    // Reverse the relief on the far elevation, keeping its normals and bevels.
    slab.frame(x, y, z, yaw + (f < 0 ? PI : 0))
    lotus(slab, sign * w * 0.364, h * 0.887, depth * 0.5, Math.min(w * 0.091, h * 0.08), 12)
    slab.frame(x, y, z, yaw)
  }
  slab.frame()
  if (depth > 1) b.carve.frame()
}

// Three shaft treatments share buffers. A narrow carved register is flanked by
// fillets and stone lozenges. They stop before the bracket and plinth mouldings.
export function shaft(b, x, y, z, h, s, variant) {
  const H = h / s,
    bottom = 0.98,
    top = H - 1.18,
    height = top - bottom
  if (height < 0.43) return
  const slab = b.slab,
    carving = b.carve
  for (let j = 0; j < 4; j++) {
    const yaw = (j * PI) / 2
    slab.frame(x, y, z, yaw, s)
    carving.frame(x, y, z, yaw, s)
    const middle = (bottom + top) * 0.5
    for (const side of [-1, 1]) {
      const p = side * 0.111
      slab.box(p, middle, 0.177, 0.021, height, 0.025, buff)
      slab.box(p * 0.79, middle, 0.178, 0.012, height, 0.01, dark)
    }
    const n = Math.ceil(height / 0.72)
    const k = (variant + (j % 2)) % 4,
      lo = k * 0.25 + 0.005
    carving.face(
      v(-0.079, bottom, 0.18),
      v(0.079, bottom, 0.18),
      v(0.079, top, 0.18),
      v(-0.079, top, 0.18),
      col(0xffede4, 1.23),
      [0, lo, 0, lo + 0.24, n, lo + 0.24, n, lo],
    )
    if (variant !== 2) {
      for (let k = 0; k <= n; k++) {
        const y = bottom + (height * k) / n
        slab.face(
          v(-0.083, y, 0.186),
          v(0, y - 0.097, 0.192),
          v(0.083, y, 0.186),
          v(0, y + 0.097, 0.192),
          warm,
        )
        slab.face(
          v(-0.052, y, 0.191),
          v(0, y - 0.061, 0.2),
          v(0.052, y, 0.191),
          v(0, y + 0.061, 0.2),
          dark,
        )
      }
    }
  }
  slab.frame(x, y, z, 0, s)
  for (const j of [bottom, top]) {
    const high = j === top
    slab.box(0, j, 0, 0.407, 0.033, 0.407, dark)
    slab.box(0, j + (high ? 0.031 : -0.031), 0, 0.421, 0.036, 0.421, buff)
  }
  slab.frame()
  carving.frame()
}

export function causeway(b, yaw) {
  const slab = b.slab.frame(0, 0, 0, yaw)
  // Narrow inlaid runners. Discrete tiles sit within the outer margin of the deck.
  for (const s of [-1, 1]) {
    const x = 0.66 * s
    slab.box(x, -0.011, 9.56, 0.2, 0.028, 10.15, dark)
    for (const u of [-1, 1]) slab.box(x + 0.089 * u, 0.002, 9.56, 0.014, 0.006, 10.15, buff)
    for (let k = 0; k < 36; k++) {
      const z = 4.64 + 0.281 * k
      slab.face(
        v(x - 0.076, 0.004, z),
        v(x, 0.004, z + 0.13),
        v(x + 0.076, 0.004, z),
        v(x, 0.004, z - 0.13),
        k % 2 ? buff : red,
      )
      slab.face(
        v(x - 0.036, 0.005, z),
        v(x, 0.005, z + 0.062),
        v(x + 0.036, 0.005, z),
        v(x, 0.005, z - 0.062),
        k % 2 ? dark : warm,
      )
    }
  }
  slab.frame()
}

export function ceiling(b, x, z, y, w, d, cols, rows) {
  // Carved cross beams and square recessed fields in the open lower hall.
  const dx = w / cols,
    dz = d / rows
  for (let i = 0; i <= cols; i++) b.slab.box(x - w / 2 + dx * i, y - 0.127, z, 0.33, 0.26, d, red)
  for (let j = 0; j <= rows; j++) b.slab.box(x, y - 0.107, z - d / 2 + dz * j, w, 0.23, 0.32, warm)
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      const X = x - w / 2 + (i + 0.5) * dx,
        Z = z - d / 2 + (j + 0.5) * dz
      for (const s of [-1, 1]) {
        b.slab.box(X + s * (dx * 0.5 - 0.26), y - 0.05, Z, 0.082, 0.12, dz - 0.43, buff)
        b.slab.box(X, y - 0.05, Z + s * (dz * 0.5 - 0.26), dx - 0.43, 0.12, 0.082, buff)
      }
      for (let k = 0; k < 3; k++)
        b.slab.cyl(
          X,
          y - 0.045 - 0.042 * k,
          Z,
          0.47 - k * 0.122,
          0.53 - k * 0.122,
          0.072,
          [dark, warm, red][k],
          8,
        )
      b.slab.cyl(X, y - 0.186, Z, 0.088, 0.15, 0.085, buff, 12)
    }
}

// A jali sits back from its sandstone surround. A few lengths of velvet hang
// over the projecting sill. Both faces of the long court use the same bay spacing.
export function galleryBay(b, s, z, i, band) {
  const X = s * 19.08
  const stone = b.slab
  for (const edge of [-1, 1]) {
    const Z = z + edge * 1.63
    stone.box(X, 6.44, Z, 0.23, 2.23, 0.1, warm)
    stone.box(X - s * 0.042, 6.44, Z + edge * 0.066, 0.18, 2.38, 0.041, buff)
    for (const y of [5.46, 7.39]) {
      stone.box(X - s * 0.051, y, Z, 0.304, 0.182, 0.19, red)
      stone.box(X - s * 0.06, y + 0.052, Z, 0.319, 0.04, 0.204, buff)
    }
  }
  for (const [y, w, d, c] of [
    [5.13, 0.14, 0.28, dark],
    [5.28, 0.18, 0.36, red],
    [5.418, 0.074, 0.5, buff],
    [7.44, 0.083, 0.27, warm],
  ]) {
    stone.box(X, y, z, d, w, 3.64, c)
  }
  band(X - s * 0.2, 5.266, z, 3.53, 0.165, 1, -s * PI * 0.5)
  if (i === 1 || i === 4) {
    const width = 1.77
    const shape = (u, t) => {
      const dip = 0.079 * sin(u * 6 * PI + 0.45 * t) + 0.025 * sin(17 * PI * u + 2.4 * t)
      return [
        s * (18.79 - 0.25 * sin(t * PI) - dip),
        5.56 - t * 1.53 + t * t * (0.06 * cos(u * 13) + 0.028 * sin(u * 27)),
        z + (u - 0.5) * width,
        undefined,
        u * 0.5,
        (1 - t) * 0.5,
      ]
    }
    b[i === 1 ? 'birds' : 'indigo'].add(grid(40, 24, shape), 0, 0, 0, 1, 1, 1, 0xfff3d6, null, false)
    const hem = grid(40, 3, (u, t) => {
      const [x, y, k] = shape(u, 0.896 + 0.103 * t)
      return [x - s * 0.007, y, k, undefined, u * 2, 1 - t]
    })
    b.vine.add(hem, 0, 0, 0, 1, 1, 1, 0xfff1d0, null, false)
    for (let k = 0; k <= 24; k++) {
      const [x, y, q] = shape(k / 24, 1)
      b.linen.beam(
        v(x, y, q),
        v(x - s * 0.018, y - 0.096 - 0.018 * cos(k), q + 0.011 * sin(k)),
        0.009,
        buff,
        0.015,
        5,
      )
    }
    b.wood.cyl(s * 18.92, 5.551, z, 0.051, 0.051, width + 0.16, 0xf7d49b, 16, [PI * 0.5, 0, 0])
    for (const end of [-1, 1])
      b.gold.egg(
        s * 18.92,
        5.551,
        z + end * (width * 0.5 + 0.119),
        0.075,
        0.075,
        0.102,
        0xeabc68,
        null,
        12,
      )
  }
}

// Sunken fields in the market passage. Shallow returns catch sun along their
// edges while the decorated centres stay in shade.
export function passage(b, band) {
  for (const s of [-1, 1]) {
    const z = 27.6,
      turn = -s * PI * 0.5
    const slab = b.slab.frame(s * 2.742, 0, z, turn)
    for (const y of [0.69, 3.61]) {
      slab.box(0, y, 0.027, 3.16, 0.292, 0.078, red)
      for (const d of [-1, 1]) slab.box(0, y + d * 0.173, 0.059, 3.18, 0.043, 0.096, buff)
      band(s * 2.674, y, z, 3.14, 0.273, 2, turn)
    }
    for (let k = -1; k <= 1; k++) {
      const x = 0.987 * k
      slab.box(x, 2.15, 0.018, 0.921, 2.34, 0.04, dark)
      slab.box(x, 2.15, 0.038, 0.79, 2.16, 0.029, red)
      for (const e of [-1, 1]) {
        slab.box(x + 0.418 * e, 2.15, 0.056, 0.043, 2.22, 0.067, buff)
        slab.box(x, 2.15 + e * 1.119, 0.056, 0.871, 0.043, 0.067, buff)
        lotus(slab, x, 2.15 + e * 0.701, 0.056, 0.163, 8)
      }
      lotus(slab, x, 2.15, 0.057, 0.323, k ? 10 : 12)
    }
    slab.frame()
  }
}
