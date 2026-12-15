import { insideCity, sin, cos, clamp, PI } from './math.js'

// A lead, never a lock. Earlier work counts even if the player comes in
// from another entrance, crosses on foot, or finishes the painting early.
export const tasks = [
  ['land', 'Reach the lake steps', 0, 50.4],
  ['dye', 'Lift the indigo cloth', -1.48, 43.94],
  ['tie', 'Help Karim with the awning', -1.83, 37.38],
  ['printer', 'Print the border', -1.83, 37.38],
  ['silver', 'Balance the rupee', -9.35, 34.66],
  ['paint', 'Find Zohra', 10.22, 22.81],
  ['grind', 'Grind the colour', 13.39, 24.4],
  ['gathering', 'Join the discussion', -3.74, -32.78],
  ['pigeons', 'Fly the pigeons', -20.22, -16.23],
  ['encore', 'Play with Yusuf', 0, 0],
  ['sketch', 'Sketch a view', 'F'],
  ['signed', 'Sign your miniature', 'B'],
  ['gift', 'Hang the finished page', 18.38, 26.55],
]
const onRoof = ['pigeons', 'Call the flock', 'R']
const descend = ['descend', 'Return to the arcade', 'E']
export function commission(w, art) {
  const done = (id) =>
    id === 'land'
      ? w.player.z <= 51
      : id === 'tie'
        ? w.tie
        : id === 'printer'
          ? w.print
          : id === 'sketch'
            ? !!art
            : id === 'signed'
              ? art?.signed
              : id === 'gift'
                ? w.exhibited
                : w.visits.includes(id)
  const step = tasks.findIndex(([id]) => !done(id))
  if (step < 0) return null
  let task = tasks[step]
  if (w.terrace) task = !w.visits.includes('pigeons') ? onRoof : descend
  if (task[0] === 'encore') {
    const p = w.people.voice
    if (p.z > 51) task = ['encore', 'Meet Yusuf in the market', -2.17, 35.31]
    else task = ['encore', 'Play with Yusuf', p.x, p.z]
  }
  return task
}

// Rasterise the same collision rectangles used by the walking controller.
// Reverse breadth-first search retains a route around closed arcade bays and
// across the four narrow pool bridges. Only the next visible bend is shown.
export function navigatorFor(w) {
  const step = 0.32,
    west = 63.6,
    nx = 366,
    nz = 299,
    mask = new Uint8Array(nx * nz)
  const X = (i) => (i % nx) * step - west,
    Z = (i) => Math.floor(i / nx) * step - 43
  const at = (x, z) => Math.round((x + west) / step) + nx * Math.round((z + 43) / step)
  for (let i = 0; i < mask.length; i++) {
    const x = X(i),
      z = Z(i),
      a = Math.max(Math.abs(x), Math.abs(z))
    if (!insideCity(x, z)) continue
    mask[i] = +(a >= 14.935 || a <= 4.11 || Math.min(Math.abs(x), Math.abs(z)) <= 0.46)
  }
  // Reserve room for the player's radius plus the half-cell lost to rounding.
  const clearance = 0.22 + step * 0.5 + 0.036
  for (const [x, z, u, v] of w.stone) {
    const l = Math.max(0, Math.ceil((x + west - clearance) / step)),
      r = Math.min(nx - 1, Math.floor((u + west + clearance) / step))
    for (
      let j = Math.max(0, Math.ceil((z + 43 - clearance) / step));
      j <= Math.min(nz - 1, Math.floor((v + 43 + clearance) / step));
      j++
    ) {
      mask.fill(0, j * nx + l, j * nx + r + 1)
    }
  }
  const parent = new Int32Array(mask.length),
    queue = new Int32Array(mask.length)
  let last = -1,
    nextPoint,
    stamp = -100,
    previous
  function nearest(x, z, valid) {
    let best = Infinity,
      id = -1,
      origin = at(x, z)
    for (let j = -4; j <= 4; j++)
      for (let i = -4; i <= 4; i++) {
        const p = origin + i + nx * j
        if (!mask[p] || (valid && parent[p] < 0)) continue
        const d = (x - X(p)) ** 2 + (z - Z(p)) ** 2
        if (d < best) {
          best = d
          id = p
        }
      }
    return id
  }
  function fill(target) {
    parent.fill(-1)
    last = target
    let count = 1
    queue[0] = target
    parent[target] = target
    const offsets = [-1, 1, -nx, nx]
    for (let k = 0; k < count; k++) {
      const q = queue[k]
      for (const d of offsets) {
        const dest = q + d
        if (mask[dest] && parent[dest] === -1) {
          parent[dest] = q
          queue[count++] = dest
        }
      }
    }
  }
  const clear = (x, z, u, v) => {
    const n = Math.ceil(Math.hypot(u - x, v - z) / 0.17)
    for (let j = 1; j <= n; j++)
      if (!mask[at(x + ((u - x) * j) / n, z + ((v - z) * j) / n)]) return false
    return true
  }
  return (x, z, u, v, t) => {
    const cell = at(u, v)
    if (
      t - stamp < 0.185 &&
      t >= stamp &&
      cell === previous &&
      nextPoint &&
      Math.hypot(x - nextPoint[0], z - nextPoint[1]) > 1
    )
      return nextPoint
    stamp = t
    previous = cell
    if (z > 51 || Math.hypot(x - u, z - v) < 2.4 || clear(x, z, u, v)) return (nextPoint = [u, v])
    const end = nearest(u, v, false)
    if (end < 0) return [u, v]
    if (end !== last) fill(end)
    let p = nearest(x, z, true)
    if (p < 0) return (nextPoint = [u, v])
    let q = p
    for (let k = 0; k < 72 && parent[p] !== p; k++) {
      p = parent[p]
      if (k < 1 || clear(x, z, X(p), Z(p))) q = p
    }
    return (nextPoint = [X(q), Z(q)])
  }
}

export function lead(w, goal, now) {
  const p = w.player,
    [id, verb, x, z] = goal
  if (typeof x === 'string') return [verb, x]
  const distance = Math.hypot(x - p.x, z - p.z)
  if (!w.route) w.route = navigatorFor(w)
  const [tx, tz] = w.route(p.x, p.z, x, z, now)
  const dx = tx - p.x,
    dz = tz - p.z
  let turn = Math.atan2(dx * cos(p.yaw) - dz * sin(p.yaw), -dx * sin(p.yaw) - dz * cos(p.yaw))
  return [verb, distance < 2.5 ? '' : Math.ceil(distance) + ' m', distance < 1.21 ? null : turn]
}

export const jobs = {
  dye: {
    name: 'Indigo vat',
    verb: 'Raise the cloth',
    beats: 2,
    period: 1.85,
    point: [-2.15, 43.81],
    eye: [-0.28, 1.69, 44.64],
    target: [-2.15, 0.81, 43.81],
    reward: 'Indigo for your border',
  },
  printer: {
    name: 'Karim’s block',
    verb: 'Press the block',
    beats: 3,
    period: 1.58,
    point: [-3.88, 37.25],
    eye: [-2.71, 1.87, 37.25],
    target: [-3.87, 0.91, 37.25],
    reward: 'A printed edge for your page',
  },
  grind: {
    name: 'The colour stone',
    verb: 'Crush the pigment',
    beats: 3,
    period: 1.39,
    point: [13.35, 25.4],
    eye: [13.35, 1.96, 24.63],
    target: [13.35, 0.936, 25.41],
    reward: 'Gold flecks for your miniature',
  },
}
export function pulse(a, t) {
  const job = jobs[a.id]
  const phase = (t - a.start) / job.period
  const value = -cos(TAU * phase)
  const zone = Math.min(0.97, 0.39 + 0.118 * a.misses)
  return { value, zone, inside: Math.abs(value) < zone, cycle: Math.floor(phase * 2) }
}
const TAU = PI * 2
export function perform(a, t) {
  const meter = pulse(a, t)
  if (t - a.last < 0.195 || meter.cycle === a.cycle) return 'wait'
  a.last = t
  if (!meter.inside) {
    a.misses++
    return 'miss'
  }
  a.cycle = meter.cycle
  a.hit = t
  a.count++
  return a.count === jobs[a.id].beats ? 'done' : 'hit'
}
