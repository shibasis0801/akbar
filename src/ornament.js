import { galleryBay } from './stonework.js'
import * as T from 'three'
import { skylineX, at, grid, v, col, PI, TAU, sin, cos, dice, clamp } from './geometry.js'

// One full repeat of cut eight-point stars and the octagons between them.
// The alpha test perforates both the panel and its shadow.
export function tracery() {
  const c = document.createElement('canvas')
  c.width = c.height = 2048
  const p = c.getContext('2d')
  p.scale(4, 4)
  p.lineJoin = 'round'
  p.strokeStyle = '#ffddbb'
  p.lineWidth = 14
  function polygon(x, y, n, r, f, a) {
    p.beginPath()
    for (let j = 0; j <= n; j++) {
      let t = (j * TAU) / n + a,
        rad = j % 2 ? f : r
      p.lineTo(x + cos(t) * rad, y + sin(t) * rad)
    }
    p.closePath()
    for (const [width, colour] of [
      [14, '#985e49'],
      [12.7, '#d49876'],
      [10.4, '#ffe3c3'],
      [8.5, '#e7b196'],
      [7, '#f7cfaa'],
    ]) {
      p.lineWidth = width
      p.strokeStyle = colour
      p.stroke()
    }
  }
  for (let i = -1; i < 3; i++)
    for (let j = -1; j < 3; j++) {
      let x = 128 + 256 * i,
        y = 128 + 256 * j
      polygon(x, y, 16, 146, 81, 0)
      polygon(x, y, 8, 59, 59, PI / 8)
      polygon(x + 128, y + 128, 8, 45, 45, 0)
    }
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 8
  return t
}
export function ornament({
  b,
  block,
  pad,
  band,
  eave,
  arch,
  pillar,
  shade,
  kiosk,
  dome,
  prop,
  ring,
  rug,
  tree,
  clocks,
  world,
}) {
  const light = 0xffdebb,
    tile = 0xffbba1,
    shadow = 0x9b5d47,
    cream = 0xf5d29e
  const r = dice(1784),
    lamps = (world.windowLights = [])
  function screen(x, y, z, w, h, a = 0, c = tile) {
    const point = (u, t) => v(x + u * cos(a), y + t, z - u * sin(a))
    b.jali.face(point(-w / 2, 0), point(w / 2, 0), point(w / 2, h), point(-w / 2, h), c, [
      0,
      0,
      w / 0.54,
      0,
      w / 0.54,
      h / 0.54,
      0,
      h / 0.54,
    ])
    for (const d of [0, h]) b.slab.box(x, y + d, z, w, 0.086, 0.154, light, [0, a, 0])
    for (const s of [-1, 1])
      b.slab.box(x + s * w * 0.5 * cos(a), y + h / 2, z - s * w * 0.5 * sin(a), 0.098, h, 0.145, tile, [
        0,
        a,
        0,
      ])
  }
  function gatheringCurtain(x, y, z, w, h, yaw, tone) {
    for (const s of [-1, 1]) {
      const g = grid(14, 14, (u, t) => {
        const fold = u * 26.7 + 3 * t,
          scale = 0.19 + 0.31 * t + 0.071 * cos(6 * t)
        const edge = 0.505 - (0.54 + 0.46 * t) * scale * u
        return [
          s * w * edge,
          h * t + 0.053 * sin(fold) + 0.12 * u * (1 - t),
          (0.112 + 0.056 * t) * sin(fold) + 0.097 * u,
          undefined,
          u,
          t * 2.6,
        ]
      })
      b[tone === 0xa73024 ? 'indigo' : tone === 0xc6722c ? 'birds' : 'linen'].add(
        g,
        x,
        y,
        z,
        1,
        1,
        1,
        tone === 0xa73024 || tone === 0xc6722c ? 0xfff3de : tone,
        [0, yaw, 0],
        false,
      )
      b.gold.box(
        x + s * 0.41 * w * cos(yaw),
        y + h * 0.32,
        z - s * 0.41 * w * sin(yaw),
        0.16 * w,
        0.091,
        0.33,
        0xd59342,
        [0, yaw, 0],
      )
      const X = x + s * 0.31 * w * cos(yaw),
        Z = z - s * 0.31 * w * sin(yaw)
      b.linen.cyl(X, y + h * 0.32 - 0.18, Z, 0.026, 0.025, 0.36, cream)
      b.gold.cyl(X, y + h * 0.32 - 0.44, Z, 0.063, 0.032, 0.18, 0xd59237)
    }
    const g = grid(22, 5, (u, t) => [
      (u - 0.5) * w,
      t * h * 0.085 - 0.25 * sin(u * PI) + 0.035 * sin(u * 48),
      0.046 * sin(u * 34) + 0.05,
      undefined,
      u * 2,
      t,
    ])
    b.vine.add(g, x, y + h * 0.89, z, 1, 1, 1, light, [0, yaw, 0], false)
  }
  function lantern(x, y, z, ceiling) {
    b.gold.cyl(x, y + (ceiling - y) * 0.5, z, 0.011, 0.011, ceiling - y, 0xb87e36, 5)
    b.gold.cyl(x, y + 0.21, z, 0.188, 0.041, 0.16, 0xa6732d, 8)
    b.gold.cyl(x, y - 0.183, z, 0.067, 0.178, 0.124, 0xc58c41, 8)
    b.gold.egg(x, y - 0.297, z, 0.042, 0.066, 0.042, 0xe4a556)
    b.linen.cyl(x, y, z, 0.142, 0.151, 0.27, 0xffc162, 8)
    for (let k = 0; k < 8; k++) {
      const a = (TAU * k) / 8
      b.gold.cyl(x + 0.151 * cos(a), y, z + 0.151 * sin(a), 0.012, 0.01, 0.28, 0x946126, 5)
    }
    lamps.push([x, z, y, 1])
  }
  // The upper parapets sit back from the eaves. Interrupted bays preserve
  // views onto the audience, and the top platform is clear for the player.
  for (const [i, w, d, n, q, h, base] of [
    [1, 14, 12, 5, 4, 3.64, 4.82],
    [2, 9.32, 8, 3, 3, 3.24, 9.04],
    [3, 6.1, 5.6, 2, 2, 2.92, 12.86],
  ]) {
    const x = -24.4 - 0.36 * i,
      z = -21.75 - 0.65 * i
    for (const s of [-1, 1])
      for (const side of [0, 1]) {
        const count = side ? q : n,
          W = side ? d : w,
          a = side ? PI / 2 : 0
        for (let j = 0; j < count; j++) {
          const offset = ((j + 0.5) / count - 0.5) * W
          const X = x + (side ? s * w * 0.5 : offset),
            Z = z + (side ? offset : s * d * 0.5)
          screen(X, base + 0.61, Z, W / count - 0.163, 0.59, a)
          if (s > 0 && j % 2 === i % 2) {
            gatheringCurtain(
              X,
              base + 0.76,
              Z,
              W / count - 0.14,
              h - 0.98,
              a,
              i === 2 ? 0xc6722c : 0x9d2c20,
            )
          } else if (s > 0) lantern(X, base + h - 0.89, Z, base + h)
        }
      }
    for (const s of [-1, 1]) {
      b.slab.box(x, base + h - 0.566, z + s * d * 0.5, w, 0.114, 0.317, light)
      b.slab.box(x + s * w * 0.5, base + h - 0.566, z, 0.317, 0.114, d, light)
    }
  }
  // Enclose the upper part of the long galleries as in the view across the pool.
  for (const s of [-1, 1]) {
    const X = s * 22.8
    b.slab.box(X, 6.35, 1, 6.93, 3.18, 23.19, tile)
    eave(X, 1, 7.92, 7.04, 23.34, 0.4)
    for (let j = 0; j < 6; j++) {
      const z = -8.62 + 3.84 * j
      galleryBay(b, s, z, j, band)
      b.wall.box(s * 19.29, 6.45, z, 0.165, 2.008, 3.28, 0x643931)
      screen(19.18 * s, 5.58, z, 3.15, 1.76, PI / 2)
      band(19.1 * s, 7.59, z, 3.7, 0.34, 3, PI / 2)
      if (j % 2 === 0)
        gatheringCurtain(s * 19.59, 0.44, z, 3.62, 3.45, PI / 2, j === 0 ? 0xa8612d : 0xa73024)
      if (j % 2 === 1) lantern(19.96 * s, 3.02, z, 4.18)
      b.slab.box(X - s * 3.64, 6.38, z - 1.82, 0.32, 3.11, 0.257, light)
    }
    kiosk(X, 8.52, 3 * s, 0.85)
    // Arch spandrels and framed recesses of the outer gate.
    for (const f of [-1, 1]) {
      const X = s * 4.8,
        Z = 27.6 + f * 1.644
      for (let j = 0; j < 2; j++) {
        const w = 3.44 - j * 0.29
        for (const d of [-1, 1]) {
          b.slab.box(X + (d * w) / 2, 3.46, Z, 0.071, 5.93 - 0.34 * j, 0.115, j ? cream : light)
          b.slab.box(X, 3.46 + d * (2.96 - 0.17 * j), Z, w, 0.082, 0.115, j ? cream : light)
        }
      }
      for (const d of [-1, 1]) {
        const dx = X + d * 1.036
        b.slab.box(dx, 3.32, Z, 0.806, 4.54, 0.11, 0xbd765b)
        for (const k of [1.47, 5.2]) band(dx, k, Z + 0.061 * f, 0.783, 0.425, 0, f > 0 ? 0 : PI)
        screen(dx, 1.86, Z + 0.073 * f, 0.69, 3.02, 0)
      }
      for (const k of [1.28, 5.78])
        b.gold.cyl(X, k, Z + 0.086 * f, 0.189, 0.157, 0.14, 0xc78043, 8, [PI / 2, 0, 0])
    }
    band(0, 7.915, 27.6 + s * 1.63, 5.65, 0.663, 2, s > 0 ? 0 : PI)
    for (let k = 0; k < 4; k++) {
      const z = 32.63 + k * 4.73
      lantern(s * 7.06, 3.37, z, 4.76)
      for (const d of [-1, 1]) {
        b.wood.box(s * 14.27, 2.11, z + d * 1.37, 0.21, 4.17, 0.102, 0xf9d5a2)
      }
      screen(s * 14.29, 1.028, z, 2.63, 2.72, PI / 2)
    }
    if (s > 0) for (let j = 0; j < 3; j++) lantern(9.09 + j * 4.46, 3.58, 23.42, 4.69)
    // Coloured canopies and storage in the caravanserai.
    for (let j = 0; j < 4; j++) {
      const x = -34 + j * 4
      gatheringCurtain(
        x,
        0.44,
        35 - 2.43 * s,
        3.8,
        3.98,
        0,
        [0xa03f30, 0xc19f65, 0x346573, 0x80463d][j],
      )
      const z = 45 + s * 1.08
      if (s < 0) rug(x, z, 3.12, 1.9)
      else {
        b.wood.box(x, 0.317, z, 2.7, 0.22, 1.23, 0xffdaa7)
        block(x, z, 2.71, 1.23)
        for (const d of [-1, 1])
          for (const t of [-1, 1])
            b.wood.cyl(x + 1.22 * d, 0.142, z + 0.51 * t, 0.06, 0.057, 0.29, 0xffdaa7)
        b.linen.box(x, 0.509, z, 2.65, 0.19, 1.19, [0xbce0d2, 0xe6b567, 0xc59459, 0x983e27][j])
        const cover = grid(20, 26, (u, t) => [
          (u - 0.5) * 1.62,
          0.614 - 0.37 * Math.max(0, (Math.abs(t - 0.5) - 0.385) / 0.115) + 0.015 * cos(u * 21 + t),
          Math.max(-0.618, Math.min(0.618, (t - 0.5) * 1.57)),
          undefined,
          u * 0.5,
          t * 0.5,
        ])
        b[['birds', 'palmette', 'indigo', 'madder'][j]].add(
          cover,
          x,
          0,
          z,
          1,
          1,
          1,
          0xffe4c9,
          null,
          false,
        )
        b.print.cyl(x + 1.054, 0.723, z, 0.184, 0.184, 1.078, 0xf7d498, 14, [PI / 2, 0, 0])
      }
      if (s > 0) prop('brass', x - 1.35, 0.019, z - 1.04, 0.48)
    }
  }
  // The central column has recessed facets separated by mouldings.
  for (let j = 0; j < 3; j++) {
    const y = 1.017 + 1.01 * j
    for (let k = 0; k < 12; k++) {
      const a = (k * TAU) / 12
      band(0.783 * sin(a), y, -34 + 0.783 * cos(a), 0.415, 0.297, j, a)
      for (const u of [0, 2]) {
        const radius = 0.71 + 0.09 * u
        const theta = ((k % 8) * PI) / 4
        if (k < 8) {
          const R = radius * 0.926
          band(
            R * sin(theta),
            y + 0.337 * (u - 1),
            -34 + R * cos(theta),
            radius * 0.75,
            0.259,
            (j + u) % 4,
            theta,
          )
        }
      }
    }
  }
  for (const s of [-1, 1]) {
    for (const d of [-1, 1]) {
      lantern(4.98 * s, 3.49, -34 + 4.41 * d, 4.56)
      screen(4.29 * s, 5.11, -34 + 6.72 * d, 4.25, 1.61)
      for (const t of [-1, 1]) {
        b.slab.box(4.25 * s + t * 1.17, 2.25, -34 + 6.68 * d, 0.142, 3.75, 0.13, light)
        b.slab.box(4.25 * s, 2.25 + t * 1.87, -34 + 6.68 * d, 2.38, 0.137, 0.136, light)
      }
    }
    if (s === 1)
      for (let j = 0; j < 4; j++) {
        const z = -4.55 + j * 3.06
        if (j !== 1) gatheringCurtain(30.6, 0.33, z, 2.9, 4.05, PI / 2, 0x9f2d22)
        lantern(40.13, 3.81, z, 4.85)
      }
    if (s > 0) {
      for (let j = -2; j <= 2; j++) {
        const z = j * 1.97
        b.slab.box(42.2, 0.37, z, 1.89, 0.76, 2, light)
        b.linen.box(42.23, 0.79, z, 1.9, 0.11, 1.98, 0xac2c24)
        for (const d of [-1, 1]) b.print.egg(42.64, 0.979, z + 0.452 * d, 0.296, 0.269, 0.431, 0xffe9bc)
      }
      block(42.2, 0, 1.96, 10)
      gatheringCurtain(43.23, 0.44, 0, 10.91, 4.16, PI / 2, 0x7b2b25)
    }
  }
  // A second bank of roofs above the parapets adds depth from the terrace.
  for (let j = 0; j < 61; j++) {
    const a = j * 2.399963,
      dist = 57 + r() * 24,
      z = cos(a) * dist,
      x = skylineX(sin(a) * dist, z)
    if (z > 43) continue
    const h = 5 + r() * 7
    b.wall.box(x, h * 0.5 - 0.31, z, 7.3, h + 0.6, 6.35, col(0xffc4a4, 0.85 + r() * 0.24))
    b.slab.box(x, h, z, 7.92, 0.46, 7.1, light)
    for (let k = -1; k <= 1; k++) {
      const X = x + 2.16 * k
      for (const s of [-1, 1]) {
        b.slab.box(X, h - 1.81, z + s * 3.197, 1.36, 2.117, 0.088, shadow)
        b.slab.box(X, h - 2.93, z + s * 3.227, 1.63, 0.158, 0.38, tile)
      }
    }
    if (j % 4 === 1) dome(x, h + 0.29, z, 1.25 + 1.66 * r(), 0xf1c68e)
    if (j % 3 === 0) tree(x + 3.2, z, h + 2 + r() * 5)
  }
}
