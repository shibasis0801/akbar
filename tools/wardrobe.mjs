// Bake nearby self-shadowing and two reductions of each tailored model.
// Vertex order, material boundaries, blended joint weights and UV seams survive.
import { build } from 'esbuild'
import { writeFile } from 'node:fs/promises'
import { MeshoptSimplifier as reducer } from 'meshoptimizer'
await build({
  entryPoints: ['src/people/cast.js'],
  platform: 'node',
  bundle: true,
  format: 'esm',
  loader: { '.bin': 'binary' },
  outfile: 'work/cast.mjs',
})
const { costume, tailors } = await import('../work/cast.mjs')
await reducer.ready
const data = []
function visibility(p, ix, n) {
  const size = 640,
    density = 285
  const depth = new Float32Array(size * size),
    x = new Float32Array(n),
    y = new Float32Array(n),
    z = new Float32Array(n)
  const total = new Float32Array(n),
    hits = new Float32Array(n)
  for (let k = 0; k < 36; k++) {
    const a = k * 2.3999632,
      s = Math.sin(a),
      c = Math.cos(a),
      v = (k + 0.5) / 18 - 1,
      h = Math.sqrt(1 - v * v)
    depth.fill(-3)
    for (let i = 0, j = 0; i < n; i++, j += 11) {
      const u = c * p[j] + s * p[j + 2],
        up = p[j + 1] - 0.9
      x[i] = 320 + density * (s * p[j] - c * p[j + 2])
      y[i] = 320 + density * (h * up - v * u)
      z[i] = h * u + v * up
    }
    for (let i = 0; i < ix.length; i += 3) {
      const a = ix[i],
        b = ix[i + 1],
        c = ix[i + 2],
        x0 = x[a],
        y0 = y[a],
        dx = x[b] - x0,
        dy = y[b] - y0,
        ex = x[c] - x0,
        ey = y[c] - y0
      const det = dx * ey - dy * ex
      if (Math.abs(det) < 0.02) continue
      const l = Math.ceil(Math.min(x0, x[b], x[c])),
        r = Math.max(x0, x[b], x[c]),
        top = Math.ceil(Math.min(y0, y[b], y[c])),
        bt = Math.max(y0, y[b], y[c])
      for (let j = top; j <= bt; j++)
        for (let k = l; k <= r; k++) {
          const u = ((k - x0) * ey - (j - y0) * ex) / det,
            w = (dx * (j - y0) - dy * (k - x0)) / det
          if (u >= 0 && w >= 0 && u + w <= 1) {
            const d = z[a] + u * (z[b] - z[a]) + w * (z[c] - z[a]),
              t = j * size + k
            if (depth[t] < d) depth[t] = d
          }
        }
    }
    for (let i = 0, j = 0; i < n; i++, j += 11) {
      const cosine = h * (c * p[j + 3] + s * p[j + 5]) + v * p[j + 4]
      if (cosine < 0.08) continue
      const diff = depth[Math.round(y[i]) * size + Math.round(x[i])] - z[i]
      total[i] += cosine
      if (diff > 0.0035)
        hits[i] += cosine * Math.min(1, (diff - 0.0035) * 200) * Math.min(1, 0.122 / diff)
    }
  }
  const out = Buffer.alloc((n + 3) & ~3)
  for (let i = 0; i < n; i++) out[i] = Math.round(255 * (1 - (0.56 * hits[i]) / Math.max(1, total[i])))
  return out
}
const u32 = (x) => Buffer.from(new Uint32Array([x]).buffer)
for (let k = 0; k < tailors.length; k++) {
  const g = costume(k),
    a = g.attributes,
    p = a.position.data.array,
    n = a.position.count,
    ix = Uint32Array.from(g.index.array)
  if (n > 65535) throw Error('Large mesh ' + n)
  const attrs = new Float32Array(7 * n)
  for (let i = 0; i < n; i++) {
    const j = i * 11,
      part = Math.max(0, Math.floor((p[j + 9] + 0.5) / 64))
    attrs.set(
      [p[j + 3], p[j + 4], p[j + 5], p[j + 9] - 64 * part, p[j + 10], part, p[j + 6] + p[j + 7]],
      7 * i,
    )
  }
  data.push(u32(n), u32(ix.length), visibility(p, ix, n))
  const face = [],
    rest = []
  for (let i = 0; i < ix.length; i += 3) {
    const head = p[11 * ix[i] + 1] > 1.462
    ;(head ? face : rest).push(ix[i], ix[i + 1], ix[i + 2])
  }
  const stats = [k, n, ix.length / 3]
  for (const far of [false, true]) {
    const parts = []
    for (const [group, budget] of [
      [face, far ? 600 : 4250],
      [rest, far ? 1200 : 5600],
    ]) {
      const [out] = reducer.simplifyWithAttributes(
        Uint32Array.from(group),
        p,
        11,
        attrs,
        7,
        [0.009, 0.009, 0.009, 0.026, 0.026, 0.12, 0.002],
        null,
        3 * budget,
        far ? 0.085 : 0.029,
        ['Prune', 'RegularizeLight', 'Permissive'],
      )
      parts.push(Buffer.from(Uint16Array.from(out).buffer))
    }
    const body = Buffer.concat(parts)
    data.push(u32(body.byteLength / 2), body)
    stats.push(body.byteLength / 6)
  }
  console.log(...stats)
}
await writeFile('src/people/wardrobe.bin', Buffer.concat(data))
