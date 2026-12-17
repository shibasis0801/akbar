import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { palace } from './palace.js'
import {
  insideCity,
  skylineX,
  Batch,
  PI,
  TAU,
  dice,
  col,
  v,
  clamp,
  sin,
  cos,
  at,
  grid,
} from './geometry.js'
import { pigeons } from './pigeons.js'
import { gamesCourt } from './court.js'
import { ornament } from './ornament.js'
import { archivolt, shaft, causeway, ceiling, passage } from './stonework.js'
import { paintingRoom } from './trades.js'
import { market } from './market.js'

export function buildCity(scene, m, world) {
  const r = dice(801),
    { mat, shade } = m,
    solid = [],
    items = [],
    clocks = [],
    movers = []
  const tile = 0xffbc9e,
    light = 0xffdabc,
    deep = 0xc98570,
    roof = 0xffb48d,
    red = 0xffae85,
    white = 0xfff6d9,
    cream = 0xeece9a,
    gold = 0xf8bd55
  const units = { pave: 5.25, wall: 6, slab: 4.3, wood: 1.94, plaster: 3, linen: 1 }
  const groups = new Map()
  function start(parent = scene) {
    const list = {}
    groups.set(list, parent)
    return new Proxy(list, {
      get(t, k) {
        return (t[k] ??= new Batch(units[k] || 1))
      },
    })
  }
  function flush() {
    for (const [list, parent] of groups)
      for (const [key, b] of Object.entries(list)) {
        if (!b.size) continue
        const g = b.build()
        const mesh = m.partition?.(g, mat[key]) ?? new T.Mesh(g, mat[key])
        mesh.castShadow = key !== 'pave' && key !== 'carpet' && key !== 'contact'
        mesh.receiveShadow = key !== 'contact'
        parent.add(mesh)
        mesh.name = key
      }
    groups.clear()
  }
  let b = start()
  function block(x, z, w, d, strength = 0.38) {
    solid.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2])
    if (strength > 0) shade(x, z, w + 0.22, d + 0.22, strength, 0.43)
  }
  // Carvings are inset panels in the stone. Each run has its own physical width.
  function band(x, y, z, w, h, k = 0, yaw = 0, brightness = 0.88) {
    let x0 = cos(yaw) * w * 0.5,
      z0 = -sin(yaw) * w * 0.5,
      d = h / 2
    let f = 1 - k * 0.25 - 0.004,
      t = f - 0.242,
      count = Math.max(1, Math.round(w / (h * 4)))
    b.carve.face(
      v(x - x0, y - d, z - z0),
      v(x + x0, y - d, z + z0),
      v(x + x0, y + d, z + z0),
      v(x - x0, y + d, z - z0),
      col(0xffebd7, brightness),
      [0, t, count, t, count, f, 0, f],
      [0.82, 0.82, 1, 1],
    )
  }
  function ring(x, y, z, w, h, d, k) {
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2,
        r = (i % 2 ? w : d) / 2 + 0.004
      band(x + sin(a) * r, y, z + cos(a) * r, i % 2 ? d : w, h, k, a)
    }
  }
  const mouldings = new Map()
  function cut(x, y, z, w, h, d, c, r = 0.009) {
    const key = [w, h, d, r].join('/')
    let g = mouldings.get(key)
    if (!g) {
      g = new RoundedBoxGeometry(w, h, d, 1, r)
      mouldings.set(key, g)
    }
    b.slab.add(g, x, y, z, 1, 1, 1, c)
  }
  function pad(x, y, z, w, d, h, c = tile, k = 1) {
    b.slab.box(x, y + h / 2, z, w, h, d, c)
    b.slab.box(x, y + h * 0.14, z, w + 0.13, 0.15 * h, d + 0.13, deep)
    cut(x, y + h - 0.038, z, w + 0.15, 0.08, d + 0.15, light)
    if (h > 0.19) ring(x, y + 0.54 * h, z, w, h * 0.68, d, k)
  }
  function wall(
    x,
    z,
    w,
    h,
    d,
    { y = 0, c = red, material = 'wall', trim = true, collision = true } = {},
  ) {
    b[material].box(x, y + h * 0.5, z, w, h, d, c)
    if (trim) {
      b.slab.box(x, y + 0.15, z, w + 0.125, 0.3, d + 0.125, deep)
      b.slab.box(x, y + 0.32, z, w + 0.16, 0.058, d + 0.16, light)
      b.slab.box(x, y + h - 0.07, z, w + 0.23, 0.14, d + 0.23, tile)
    }
    if (y < 1.8 && collision) block(x, z, w, d, 0.53)
  }
  const brackets = new Map()
  // Scalloped cut ends of the stone brackets under each projecting beam.
  function bracket(x, y, z, h, yaw) {
    let profile = brackets.get('profile')
    if (!profile) {
      const s = new T.Shape()
      s.moveTo(0, 0)
      s.lineTo(0.87, 0)
      s.lineTo(0.87, -0.105)
      for (let j = 0; j < 3; j++) {
        const a = 0.87 - j * 0.203,
          t = -0.105 - j * 0.188
        s.bezierCurveTo(a + 0.025, t - 0.172, a - 0.102, t - 0.19, a - 0.147, t - 0.121)
        s.lineTo(a - 0.203, t - 0.188)
      }
      s.bezierCurveTo(0.22, -0.78, 0.18, -0.83, 0, -0.86)
      s.lineTo(0, 0)
      profile = new T.ExtrudeGeometry(s, { curveSegments: 5, depth: 0.206, bevelEnabled: false })
      profile.translate(0, 0, -0.103)
      brackets.set('profile', profile)
    }
    b.slab.add(profile, x, y, z, h, h, h, tile, [0, yaw, 0])
    b.slab.cyl(
      x + cos(yaw) * 0.72 * h,
      y - 0.143 * h,
      z - sin(yaw) * 0.72 * h,
      0.061 * h,
      0.073 * h,
      0.23 * h,
      light,
      8,
      [0, yaw, PI / 2, 'YXZ'],
    )
  }
  function pillar(x, z, y = 0, h = 4.4, s = 1, ornate = true) {
    const c = col(tile, 0.85 + r() * 0.19)
    if (y < 1.5 && h > 3.4 && (Math.abs(x) < 49 || (x < -49 && z > 16 && z < 40)) && z > -42)
      shaft(b, x, y, z, h, s, Math.abs(Math.round(x * 3 + z * 7)) % 4)
    if (y < 1.6) block(x, z, 0.47 * s, 0.47 * s)
    if (ornate) pad(x, y, z, 0.56 * s, 0.56 * s, 0.44 * s, c, 0)
    else b.slab.box(x, y + 0.2 * s, z, 0.58 * s, 0.4 * s, 0.58 * s, c)
    const H = h - 0.83 * s
    cut(x, y + H * 0.5 + 0.38 * s, z, 0.355 * s, H, 0.355 * s, c)
    if (ornate) {
      for (const sign of [-1, 1])
        for (const side of [-1, 1])
          b.slab.cyl(
            x + side * 0.159 * s,
            y + H * 0.5 + 0.39 * s,
            z + sign * 0.159 * s,
            0.044 * s,
            0.04 * s,
            H,
            light,
            12,
          )
      for (let j of [0.76, h / s - 0.95]) {
        ring(x, y + j * s, z, 0.356 * s, 0.32 * s, 0.356 * s, 2)
        for (const t of [-1, 1])
          b.slab.box(x, y + (j + t * 0.174) * s, z, 0.413 * s, 0.046 * s, 0.413 * s, light)
      }
    }
    cut(x, y + h - 0.52 * s, z, 0.54 * s, 0.19 * s, 0.54 * s, c)
    cut(x, y + h - 0.335 * s, z, 0.68 * s, 0.24 * s, 0.68 * s, deep)
    for (let j = 0; j < 4; j++) {
      if (ornate) bracket(x, y + h - 0.12 * s, z, s, (PI * j) / 2)
      else if (j < 2)
        b.slab.box(x, y + h - 0.27 * s, z, 1.36 * s, 0.17 * s, 0.32 * s, c, [0, (PI * j) / 2, 0])
    }
    b.slab.box(x, y + h - 0.09 * s, z, 0.85 * s, 0.21 * s, 0.85 * s, c)
  }
  function dome(x, y, z, r, c = cream) {
    const near = Math.abs(x) < 59 && Math.abs(z) < 53
    const sides = near ? 64 : 32
    b.slab.cyl(x, y + 0.11 * r, z, r * 1.01, r, 0.23 * r, tile, sides)
    b.slab.cyl(x, y + 0.24 * r, z, r * 1.08, r * 1.06, 0.09 * r, light, sides)
    const points = [
      [1, 0.27],
      [0.995, 0.39],
      [0.94, 0.58],
      [0.82, 0.76],
      [0.57, 0.959],
      [0.3, 1.07],
      [0.12, 1.15],
      [0, 1.18],
    ]
    const cupola = new T.LatheGeometry(
      new T.SplineCurve(points.map(([a, d]) => new T.Vector2(a, d))).getPoints(near ? 22 : 9),
      sides,
    )
    b.plaster.add(cupola, x, y, z, r, r, r, c, null, false, 4, 1)
    for (let i = 0; i < 14; i++) {
      const a = (i * TAU) / 14
      b.slab.egg(
        x + 0.13 * r * cos(a),
        y + 1.098 * r,
        z + 0.13 * r * sin(a),
        0.129 * r,
        0.065 * r,
        0.08 * r,
        light,
        [0, -a, 0],
        near ? 14 : 8,
      )
    }
    b.gold.cyl(x, y + 1.34 * r, z, 0.043 * r, 0.009 * r, 0.56 * r, gold, near ? 18 : 8)
    for (let j = 0; j < 3; j++)
      b.gold.egg(
        x,
        y + (1.19 + j * 0.12) * r,
        z,
        (0.11 - 0.025 * j) * r,
        0.063 * r,
        (0.11 - 0.025 * j) * r,
        gold,
        null,
        near ? 20 : 12,
      )
  }
  function kiosk(x, y, z, s = 1, c = white) {
    b.slab.box(x, y + 0.1 * s, z, 2.9 * s, 0.2 * s, 2.9 * s, tile)
    for (const d of [-1, 1])
      for (const j of [-1, 1])
        pillar(x + d * 1.13 * s, z + j * 1.13 * s, y + 0.2 * s, 2.6 * s, 0.65 * s, false)
    pad(x, y + 2.8 * s, z, 3 * s, 3 * s, 0.3 * s, tile, 3)
    b.slab.box(x, y + 3.11 * s, z, 3.45 * s, 0.093 * s, 3.45 * s, light)
    dome(x, y + 3.15 * s, z, s * 1.25, c)
  }
  function eave(x, z, y, w, d, project = 0.77) {
    pad(x, y, z, w + 0.4, d + 0.4, 0.45, tile, 1)
    b.slab.box(x, y + 0.48, z, w + 0.58, 0.11, d + 0.58, light)
    for (let j = 0; j < 4; j++) {
      const a = (j * PI) / 2,
        dx = cos(a),
        dz = -sin(a),
        edge = (j % 2 ? w : d) / 2 + 0.15,
        L = (j % 2 ? d : w) / 2 + 0.15
      const p = (u, l) =>
        v(x + dx * u + sin(a) * (edge + l), y + 0.48 - l * 0.33, z + dz * u + cos(a) * (edge + l))
      b.slab.face(p(-L - project, project), p(L + project, project), p(L, 0), p(-L, 0), light, [
        0,
        0,
        L,
        0,
        L,
        0.6,
        0,
        0.6,
      ])
      const center = p(0, project)
      b.slab.box(center.x, center.y, center.z, 2 * (L + project), 0.12, 0.095, tile, [0, a, 0])
    }
  }
  function hall(x, z, w, d, n, q, h, y = 0, ornate = true) {
    shade(x, z, w, d, 0.39, 2.6)
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= q; j++) {
        if (i > 0 && i < n && j > 0 && j < q) continue
        const a = x - w * 0.5 + (i * w) / n,
          c = z - d * 0.5 + (j * d) / q
        pillar(a, c, y, h, clamp(h / 4, 0.68, 1.25), ornate)
      }
    eave(x, z, y + h, w, d)
  }
  // An ogee is cut out of the spandrel. The opening itself stays clear.
  function arch(x, z, y, w, h, depth, yaw = 0, c = red) {
    const p = new T.Shape()
    p.moveTo(-w / 2, h * 0.53)
    p.bezierCurveTo(-w * 0.5, h * 0.783, -w * 0.23, h * 0.827, 0, h * 0.976)
    p.bezierCurveTo(w * 0.23, h * 0.827, w * 0.5, h * 0.783, w * 0.5, h * 0.53)
    p.lineTo(w / 2, h)
    p.lineTo(-w / 2, h)
    p.closePath()
    const g = new T.ExtrudeGeometry(p, { depth, bevelEnabled: false, curveSegments: 14 })
    g.translate(0, 0, -depth * 0.5)
    b.slab.add(g, x, y, z, 1, 1, 1, c, [0, yaw, 0])
    for (const sign of [-1, 1]) {
      const curve = new T.CubicBezierCurve3(
        v(w * 0.5 * sign, h * 0.53, 0),
        v(w * 0.5 * sign, h * 0.783, 0),
        v(w * 0.23 * sign, h * 0.827, 0),
        v(0, h * 0.976, 0),
      )
      if (w >= 2.8) archivolt(b, x, y, z, yaw, depth, w, h, curve, sign)
      const edge = new T.TubeGeometry(curve, 17, 0.059, 6, false)
      for (const f of [-1, 1])
        b.slab.add(
          edge,
          x + sin(yaw) * depth * 0.5 * f,
          y,
          z + cos(yaw) * depth * 0.5 * f,
          1,
          1,
          1,
          light,
          [0, yaw, 0],
        )
    }
  }
  function lattice(x, y, z, w, h, yaw = 0, c = tile) {
    const beam = (s, t, u, d, rad) =>
      b.slab.beam(
        v(x + s * cos(yaw), y + t, z - s * sin(yaw)),
        v(x + u * cos(yaw), y + d, z - u * sin(yaw)),
        rad,
        c,
        rad,
        4,
      )
    for (let j = 0; j < 2; j++) b.slab.box(x, y + j * h, z, w, 0.09, 0.16, c, [0, yaw, 0])
    const steps = Math.floor(w / 0.166)
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps - 0.5) * w
      for (const sign of [-1, 1]) {
        const length = Math.min(h, w / 2 - a)
        if (length > 0.001)
          beam(a, sign < 0 ? h : 0, a + length, (sign < 0 ? h : 0) + length * sign, 0.018)
        if (i === 0)
          for (let l = w / steps; l < h; l += w / steps)
            beam(a, sign < 0 ? h - l : l, a + h - l, sign < 0 ? 0 : h, 0.018)
      }
    }
  }
  function panel(x, y, z, w, h, key, turn = 0, c = white) {
    const dx = w * 0.5 * cos(turn),
      dz = -w * 0.5 * sin(turn)
    b[key].face(
      v(x - dx, y - h * 0.5, z - dz),
      v(x + dx, y - h * 0.5, z + dz),
      v(x + dx, y + h * 0.5, z + dz),
      v(x - dx, y + h * 0.5, z - dz),
      c,
    )
    const end = b[key].size
    for (let j = 0; j < 4; j++) {
      b[key].buf[(end - 4 + j) * 11 + 9] = j === 1 || j === 2 ? 1 : 0
      b[key].buf[(end - 4 + j) * 11 + 10] = j >= 2 ? 1 : 0
    }
  }
  function rug(x, z, w, d, y = 0.014, c = 0xefd394) {
    const a = w / 2,
      l = d / 2
    const runner = d > w * 1.38 || (x < -36 && z > 0)
    b[runner ? 'medallion' : 'carpet'].face(
      v(x - a, y, z + l),
      v(x + a, y, z + l),
      v(x + a, y, z - l),
      v(x - a, y, z - l),
      col(0xfff3e1, 1.45),
      [0, 0, 1, 0, 1, 1, 0, 1],
    )
    for (const s of [-1, 1]) {
      b.vine.face(
        v(x + s * (a + 0.016), y + 0.012, z + l),
        v(x + s * (a + 0.154), y + 0.012, z + l),
        v(x + s * (a + 0.154), y + 0.012, z - l),
        v(x + s * (a + 0.016), y + 0.012, z - l),
        0xffe9c7,
        [0, 0, 0, 1, Math.ceil(d / 1.28), 1, Math.ceil(d / 1.28), 0],
      )
      b.linen.box(x + s * (a + 0.08), y, z, 0.17, 0.02, d + 0.25, c)
      b.linen.box(x, y, z + s * (l + 0.07), w, 0.02, 0.16, 0xb94a31)
      for (let i = 0; i < 30; i++)
        b.linen.box(x - a + (i * w) / 30, y, z + s * (l + 0.2), 0.022, 0.012, 0.157, cream)
    }
  }
  function prop(kind, x, y, z, size, parent = scene, turn = r() * TAU) {
    items.push([kind, parent, x, y, z, size, turn])
  }
  function tree(x, z, h) {
    if (x > -54 && x < 33 && z < 50 && z > -43) block(x, z, 0.54, 0.54)
    b.wood.cyl(x, h * 0.19, z, h * 0.037, h * 0.018, h * 0.38, 0xaf937d, 10)
    for (let j = 0; j < 5; j++) {
      const a = j * 2.39
      const p = v(x + 0.165 * h * cos(a), 0.422 * h, z + 0.165 * h * sin(a))
      b.wood.beam(v(x, 0.17 * h, z), p, 0.022 * h, 0xa4927d, 0.009 * h, 7)
    }
    for (let j = 0; j < 3; j++) {
      const a = (j * PI) / 3 + x,
        w = 0.55 * h,
        l = 0.001 + j / 3,
        t = 0.3339
      const p = (u, y) => v(x + u * w * cos(a), y * h, z + u * w * sin(a))
      b.tree.face(p(-1, 0.1), p(1, 0.1), p(1, 1.19), p(-1, 1.19), 0xc3ca98, [
        l,
        t,
        l + 0.331,
        t,
        l + 0.331,
        0.664,
        l,
        0.664,
      ])
    }
  }
  // Courtyard, water steps, bridge piers, central island and pierced parapets.
  b.pave.box(0, -0.46, 32.815, 116, 0.92, 36.37, light)
  b.pave.box(-61, -0.46, 28, 6, 0.92, 23, light)
  b.pave.box(0, -0.5, -32.315, 116, 1, 35.37, light)
  for (const s of [-1, 1]) {
    b.pave.box(s * 36.315, -0.5, 0, 43.37, 1, 29.26, light)
    for (let j = 0; j < 3; j++) {
      const at = s * (14.51 - j * 0.221)
      b.slab.box(at, -0.515 - 0.181 * j, 0, 0.29, 0.71, 29.26, tile)
      b.slab.box(0, -0.515 - 0.181 * j, at, 29.26, 0.71, 0.29, tile)
    }
  }
  pad(0, -1.21, 0, 9, 9, 1.21, tile, 0)
  b.pave.box(0, 0.015, 0, 8.89, 0.03, 8.89, light)
  // Keep the four paths clear around the musicians' woven mat.
  rug(0, 0, 3.24, 3.71, 0.034)
  for (let j = 0; j < 4; j++) {
    const a = (j * PI) / 2,
      X = (u, d) => u * cos(a) + sin(a) * d,
      Z = (u, d) => -u * sin(a) + cos(a) * d
    causeway(b, a)
    b.slab.box(X(0, 9.56), -0.097, Z(0, 9.56), 1.59, 0.195, 10.16, light, [0, a, 0])
    for (let k = 0; k < 2; k++) {
      const d = 7.36 + k * 4.4
      b.slab.box(X(0, d), -0.76, Z(0, d), 1.04, 1.21, 0.81, tile, [0, a, 0])
      for (let l = 0; l < 3; l++)
        b.slab.box(
          X(0, d),
          -0.41 + l * 0.082,
          Z(0, d),
          1.22 + l * 0.125,
          0.103,
          0.95 + l * 0.13,
          light,
          [0, a, 0],
        )
    }
    for (const side of [-1, 1]) {
      const x = X(0.76 * side, 9.56),
        z = Z(0.76 * side, 9.56)
      band(x, -0.117, z, 10.12, 0.148, 3, a + (side * PI) / 2)
      const cx = X(2.56 * side, 4.36),
        cz = Z(2.56 * side, 4.36)
      b.slab.box(cx, 0.116, cz, 3.58, 0.21, 0.227, tile, [0, a, 0])
      lattice(cx, 0.183, cz, 3.5, 0.555, a)
      b.slab.box(cx, 0.778, cz, 3.6, 0.101, 0.257, light, [0, a, 0])
      block(cx, cz, j % 2 ? 0.22 : 3.48, j % 2 ? 3.48 : 0.22)
      for (let u of [0.928, 2.62, 4.284]) {
        const x = X(side * u, 4.36),
          z = Z(side * u, 4.36)
        b.slab.box(x, 0.442, z, 0.237, 0.866, 0.237, tile)
        b.slab.cyl(x, 0.906, z, 0.154, 0.108, 0.111, light, 12)
        b.slab.egg(x, 1.033, z, 0.12, 0.123, 0.12, tile, null, 12)
      }
    }
  }
  flush()
  // The Panch Mahal steps down in area each storey and across the silhouette.
  b = start()
  for (const [i, w, d, n, q, h, base] of [
    [0, 16.8, 15, 6, 5, 4.24, 0],
    [1, 14, 12, 5, 4, 3.64, 4.82],
    [2, 9.32, 8, 3, 3, 3.24, 9.04],
    [3, 6.1, 5.6, 2, 2, 2.92, 12.86],
  ]) {
    const x = -24.4 - 0.36 * i,
      z = -21.75 - 0.65 * i
    hall(x, z, w, d, n, q, h, base, i < 2)
    if (i === 0) ceiling(b, x, z, base + h, w, d, n, q)
    for (let j = 1; j < n; j++)
      for (let k = 1; k < q; k++)
        pillar(x - w / 2 + (j * w) / n, z - d / 2 + (k * d) / q, base, h, i === 0 ? 0.93 : 0.7, i === 0)
    if (i > 0) pad(x, base - 0.02, z, w + 0.39, d + 0.39, 0.58, deep, 2)
  }
  kiosk(-25.5, 16.39, -23.67, 1.075, white)
  for (let j = 0; j < 4; j++) {
    const a = (j * PI) / 2
    const x = -25.48 + (j % 2 ? 3.012 : 0) * sin(a),
      z = -23.7 + (j % 2 ? 0 : 2.783) * cos(a),
      w = j % 2 ? 5.56 : 6.03
    lattice(x, 16.414, z, w, 0.52, a)
    b.slab.box(x, 16.982, z, w + 0.12, 0.096, 0.15, light, [0, a, 0])
    b.slab.box(x, 16.359, z, w + 0.12, 0.138, 0.15, tile, [0, a, 0])
  }
  world.onTerrace = (x, z) => {
    const a = Math.abs(x + 25.48),
      b = Math.abs(z + 23.7)
    return a < 2.75 && b < 2.55 && (Math.abs(a - 1.216) > 0.398 || Math.abs(b - 1.214) > 0.398)
  }
  flush()
  b = start()
  // North end. Central column, thirty-six radial brackets and four diagonal walks.
  const zHall = -34
  hall(0, zHall, 15, 14, 4, 4, 7.52)
  for (const s of [-1, 1]) {
    for (const k of [-1, 1]) {
      wall(s * 4.36, zHall + k * 6.97, 5.88, 7.5, 0.43, { material: 'slab' })
      wall(s * 7.47, zHall + k * 4.16, 0.43, 7.5, 5.62, { material: 'slab' })
      panel(
        s * 4.26,
        2.53,
        zHall + k * 6.739,
        1.38,
        2.49,
        k < 0 ? (s < 0 ? 'horse' : 'audience') : s < 0 ? 'babur' : 'building',
        k < 0 ? 0 : PI,
      )
      lattice(s * 4.33, 5.1, zHall + k * 7.24, 3.8, 1.5)
      kiosk(s * 6.2, 8.1, zHall + k * 5.8, 0.85, tile)
      b.slab.box(s * 3.44, 4.68, zHall + 3.3 * k, 1.17, 0.36, 8.57, tile, [0, (PI / 4) * s * k, 0])
    }
    arch(0, zHall + s * 7, 0, 2.92, 4.8, 0.39)
    arch(s * 7.47, zHall, 0, 2.81, 4.8, 0.455, PI / 2)
    b.slab.box(0, 6.05, zHall + s * 7, 3.18, 2.86, 0.41, tile)
    b.slab.box(s * 7.46, 6.05, zHall, 0.45, 2.86, 3.1, tile)
    pad(0, 4.57, zHall + s * 6.36, 14.52, 1.66, 0.33)
    pad(s * 6.8, 4.57, zHall, 1.58, 12.29, 0.33)
  }
  pad(0, 0, zHall, 1.8, 1.8, 0.56)
  block(0, zHall, 1.89, 1.89)
  for (let i = 0; i < 9; i++) {
    const R = 0.71 + (i % 3) * 0.09
    b.slab.cyl(0, 0.68 + i * 0.337, zHall, R, R, 0.324, i % 2 ? tile : deep, i % 2 ? 12 : 8)
    b.slab.cyl(0, 0.844 + i * 0.337, zHall, R + 0.046, R + 0.046, 0.063, light, 12)
  }
  for (let i = 0; i < 36; i++) {
    const a = (i * TAU) / 36
    for (let k = 0; k < 2; k++)
      bracket(cos(a) * (0.62 + k * 0.453), 4.1 + 0.42 * k, zHall - sin(a) * (0.62 + k * 0.453), 1.1, a)
  }
  b.slab.cyl(0, 4.64, zHall, 1.94, 2.11, 0.33, tile, 48)
  b.slab.cyl(0, 4.82, zHall, 2.18, 2.18, 0.13, light, 48)
  shade(0, zHall, 15, 14, 0.41, 2)
  rug(-3.72, zHall, 3.7, 5.6)
  flush()
  b = start()
  // A second way up from the lake through the arcades and shrine court.
  for (const side of [-1, 1]) {
    hall(-44.8, side * 12.15, 16, 5.4, 4, 1, 4.1)
    wall(-44.8, side * 14.9, 16, 4.1, 0.53)
    tree(-35.7, side * 8.3, 7.8)
  }
  hall(-51, 0, 6, 19, 2, 5, 5.18)
  wall(-54, 0, 0.62, 5.2, 19)
  dome(-51, 5.76, 0, 4.24, 0xffecd4)
  for (const s of [-1, 1]) kiosk(-51, 5.76, 7 * s, 0.89)
  pad(-50.8, 0, 0, 2.6, 4.8, 0.69, light, 2)
  block(-50.8, 0, 2.65, 4.8)
  for (let j = -2; j <= 2; j++) rug(-45.4, 3.18 * j, 3.8, 2.51)
  // Keep distant structures out of the same bounds. Each camera can then
  // reject whole streets without changing the geometry or the view distance.
  b = start()
  for (let j = 0; j < 2; j++) {
    const z = 35 + j * 10
    hall(-28, z, 17, 5, 4, 1, 4.76)
    tree(-16, z, 8.1)
  }
  for (const s of [-1, 1]) wall(-25.55 + s * 3.97, 26.5, 3.62, 7, 3.4)
  arch(-25.55, 26.5, 0, 4.32, 7.06, 3.32)
  eave(-25.55, 26.5, 7.03, 11.76, 3.75)
  for (const s of [-1, 1]) kiosk(-25.55 + s * 4.07, 7.68, 26.5, 0.88)
  flush()
  // Seating, parallel galleries, offices and the eastern garden.
  for (const side of [-1, 1]) {
    b = start()
    hall(side * 23, 1, 7, 23, 2, 6, 4.17)
    wall(side * 26.5, 1, 0.41, 4.14, 23, { material: 'slab' })
    for (let z = -8; z <= 10; z += 3.7) {
      band(side * 26.28, 1.96, z, 3.3, 0.47, 2, (-side * PI) / 2)
    }
    b = start()
    for (let i = 0; i < 5; i++) {
      let x = side * (19 + 6 * i)
      wall(x, -43, 6, 5.5, 0.58)
      arch(x, -43, 0.35, 4, 4.72, 0.93)
    }
  }
  b = start()
  for (const d of [-1, 1]) {
    for (let i = 0; i < 4; i++) tree(32 + 5 * i, 10.4 * d, 5.6 + r() * 5)
  }
  hall(37, 0, 13, 12, 4, 3, 4.85)
  for (let i = -1; i <= 1; i++) rug(37 + i * 3, 0, 2.37, 8.5)
  b = start()
  for (let s of [-1, 1]) {
    if (s === 1) wall(54, 2, 1.4, 4.36, 90)
    else {
      wall(-54, -13, 1.4, 4.36, 60)
      wall(-54, 43, 1.4, 4.36, 8)
    }
    wall(s * 24, -44, 48, 4.6, 1)
    hall(s * 15, -37, 9, 6, 3, 2, 4.73)
    tree(11.5 * s, -24.9, 7.54)
  }
  flush()
  b = start()
  // The atelier's colonnade faces the pool, its windows open to the lane.
  hall(14, 23.5, 14, 9, 4, 2, 4.7)
  wall(21, 23.5, 0.65, 4.73, 9, { material: 'plaster', c: 0xffd79f })
  for (const s of [-1, 1]) {
    wall(14 + s * 4.4, 27.89, 5.2, 4.69, 0.49, { material: 'plaster', c: white })
    wall(7, 23.5 + s * 3.12, 0.46, 4.69, 2.67, { material: 'slab' })
  }
  for (let i = 0; i < 3; i++) {
    const z = 20.69 + i * 2.7
    panel(20.652, 2.1, z, 1.63, 2.38, ['building', 'babur', 'audience'][i], -PI / 2)
  }
  arch(7, 23.5, 0, 3.7, 4.72, 0.48, PI / 2)
  rug(13.67, 23.47, 8.4, 6.16)
  paintingRoom(b)
  for (const s of [-1, 1]) {
    const z = 23.5 + s * 2
    b.wood.box(14, 0.784, z, 5.32, 0.133, 1.16, 0xb48865)
    block(14, z, 5.37, 1.28)
    for (let j of [-1, 1])
      for (let k of [-1, 1]) b.wood.cyl(14 + 2.45 * j, 0.382, z + k * 0.49, 0.051, 0.07, 0.75, 0xb28558)
    for (let j = 0; j < 5; j++) {
      if (s > 0 && (j === 2 || j === 4)) continue
      let x = 11.98 + j * 0.715
      const key = ['horse', 'audience', 'babur', 'building', 'debate'][j]
      b.plain.box(x, 0.856, z, 0.55, 0.017, 0.816, white)
      if (s > 0 && j < 2) continue
      b[key].face(
        v(x - 0.265, 0.87, z + 0.38),
        v(x + 0.265, 0.87, z + 0.38),
        v(x + 0.265, 0.87, z - 0.38),
        v(x - 0.265, 0.87, z - 0.38),
        white,
        [0, 0, 1, 0, 1, 1, 0, 1],
      )
    }
    for (let i = 0; i < 5; i++) {
      const x = 15.48 + i * 0.201
      b.gold.cyl(x, 0.915, z, 0.064, 0.095, 0.126, gold, 18)
      b.plain.cyl(
        x,
        0.981,
        z,
        0.077,
        0.077,
        0.01,
        [0x17348b, 0xad271c, 0xeaa32b, 0x0d8777, 0xeccb99][i],
        16,
      )
      b.wood.beam(v(x, 0.96, z), v(x + 0.065, 0.95 + r() * 0.23 + 0.15, z + 0.02), 0.008, 0xccad86)
    }
    prop('brass', 16.28, 0.86, z + 0.3, 0.29)
  }
  for (const d of [-1, 1]) {
    kiosk(14 + 5.3 * d, 5.25, 23.25, 0.94)
  }
  flush()
  b = start()
  // Gate over the central lane. A second door opens onto the column court.
  for (let s of [-1, 1]) {
    wall(s * 4.8, 27.6, 4.12, 8.47, 3.2, { material: 'slab' })
    pad(s * 4.8, 0, 27.6, 4.26, 3.29, 0.62)
    ring(s * 4.8, 6.92, 27.6, 4.12, 0.63, 3.2, 1)
    for (const k of [-1, 1]) pillar(s * 4.81, 27.6 + 1.73 * k, 0, 5.7, 1.45)
    for (const k of [-1, 1]) band(s * 4.8, 7.67, 27.6 + 1.608 * k, 4, 0.46, 2)
  }
  arch(0, 27.6, 0, 5.56, 7.39, 3.21)
  passage(b, band)
  wall(0, 27.6, 5.6, 1.15, 3.2, { y: 7.37, collision: false })
  eave(0, 27.6, 8.5, 13.8, 3.4)
  kiosk(-5, 9.17, 27.6, 1, tile)
  kiosk(5, 9.17, 27.6, 1, tile)
  lattice(0, 9.1, 29.17, 7, 0.82)
  b = start()
  hall(-13, 23.6, 11, 6.6, 3, 2, 4.51)
  tree(-20.65, 17, 8.54)
  for (let side of [-1, 1]) {
    b = start()
    hall(10.83 * side, 39.7, 7.42, 17.6, 2, 5, 4.76)
    wall(14.55 * side, 39.7, 0.44, 4.75, 17.69)
    kiosk(10.89 * side, 5.35, 47, 1)
    for (let i = 0; i < 3; i++) tree(side * (17.2 + i * 8), 49, 6.37 + r() * 4.01)
  }
  flush()
  b = start()
  // Beyond the boundary the roofs break up into courtyards, trees and drums.
  for (let j = 0; j < 95; j++) {
    let a = j * 2.39996,
      D = 66 + r() * 37,
      z = D * cos(a),
      x = skylineX(D * sin(a) - 8, z)
    if (z > 47) continue
    let h = r() * 7 + 2.4,
      yw = r() * 7 + 6
    b.wall.box(x, h * 0.5 - 1, z, yw, h + 2, 10, col(red, 0.66 + 0.37 * r()))
    b.slab.box(x, h, z, yw + 0.65, 0.41, 10.75, light)
    if (j % 6 === 0) dome(x, h, z, 1.8 + r() * 2.4)
    if (j % 3 === 0) tree(x + 5, z - 3, h + 5)
  }
  // Low broken ridges, a far shoreline, and small settlements visible above the roofs.
  const ridge = (a, i) =>
    2.68 * sin(5 * a + i) +
    1.83 * sin(11 * a + 3 * i) +
    0.89 * sin(24 * a + i) +
    0.56 * sin(39 * a + 2 * i) +
    0.21 * cos(117 * a)
  for (let i = 0; i < 3; i++) {
    const land = grid(480, 12, (u, t) => {
      const angle = TAU * u,
        d = 94 + 40 * i + t * 42 + 4.4 * sin(angle * 9 + i)
      const h =
        (5 + 2.4 * i + ridge(angle, i) + 0.27 * sin(t * 39 + angle * 107)) *
        Math.pow(Math.max(0, sin(PI * t)), 0.74)
      return [d * cos(angle), h - 1.7, d * sin(angle), undefined, 90 * u, 7 * t]
    })
    b.plaster.add(land, 0, 0, 0, 1, 1, 1, [0x787955, 0x6d6255, 0x635e54][i], null, false)
  }
  for (let j = 0; j < 130; j++) {
    const a = (TAU * j) / 130,
      d = 91 + r() * 11,
      x = sin(a) * d,
      z = cos(a) * d
    if (z > 55 && Math.abs(x) < 24) continue
    const h = 1.36 + r() * 3.7,
      w = 2 + r() * 3.5
    b.wall.box(x, 0.5 * h - 1, z, w, h + 2, w * 0.79, 0xe6b893)
    b.slab.box(x, h, z, w + 0.31, 0.133, w * 0.79 + 0.3, 0xffd6ac)
    if (j % 9 === 0) dome(x, h, z, 1.62, 0xf4debc)
    if (j % 2 === 0) tree(x + 2, z, h + 2.9 + r() * 4.4)
  }
  for (let j = 0; j < 35; j++) {
    const x = (r() - 0.5) * 148,
      z = 83 + 4 * sin(j * 0.7) + r() * 4.1,
      h = 2.9 + 5 * r()
    if (j % 5 === 0) {
      b.wall.box(x, h * 0.31 - 1, z, 4.8, h * 0.62 + 2, 5.4, red)
      dome(x, h * 0.62, z, 1.83)
    } else tree(x, z, h)
  }
  b.plain.box(0, -1.46, 93, 210, 2.88, 24, 0x958057)
  flush()
  b = start()
  clocks.push(pigeons(scene, world))
  gamesCourt({ world, b, clocks, start, scene })
  ornament({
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
  })
  flush()
  b = start()
  const batch = () => b
  market({ batch, items, shade, clocks, block, prop, panel, scene, start, mat, rug, world, movers })
  flush()
  // A separate batch keeps the palace out of views down the market lane.
  b = start()
  palace({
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
  })
  flush()
  world.stone = solid
  world.can = (x, z) => {
    if (!insideCity(x, z)) return false
    if (
      Math.max(Math.abs(x), Math.abs(z)) < 14.74 &&
      Math.max(Math.abs(x), Math.abs(z)) > 4.3 &&
      Math.min(Math.abs(x), Math.abs(z)) > 0.66
    )
      return false
    for (const [x0, z0, x1, z1] of solid)
      if (x > x0 - 0.22 && x < x1 + 0.22 && z > z0 - 0.22 && z < z1 + 0.22) return false
    return true
  }
  return { items, clocks, movers }
}
