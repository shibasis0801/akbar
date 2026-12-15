import * as T from 'three'
import { PI, TAU, cos, sin, v, at, clamp, mix, smooth } from './geometry.js'

// Short, invented two-player rules. The court's paving doubles as the board.
// The four outside edges connect round the centre. Both players walk the same
// track, racing home from opposite arms. A star protects its occupant.
export const courtZ = -21.31,
  square = 0.57
const path = []
for (let side = 0; side < 4; side++) {
  const a = (side * PI) / 2
  for (const [x, z] of [
    [-1, 2],
    [-1, 3],
    [-1, 4],
    [-1, 5],
    [0, 5],
    [1, 5],
    [1, 4],
    [1, 3],
    [1, 2],
  ]) {
    path.push([Math.round(x * cos(a) + z * sin(a)), Math.round(z * cos(a) - x * sin(a))])
  }
}
const finish = path.length
const index = (step, k) => (step + (k >= 2 ? finish / 2 : 0)) % finish
export const emptyBoard = () => ({
  steps: [0, 0, 0, 0],
  roll: 0,
  turns: 0,
  note: 'Your counters are red. Bring both home first.',
  winner: 0,
})
export function throwShells(random = Math.random) {
  let open = 0
  for (let j = 0; j < 6; j++) if (random() < 0.49) open++
  return open || 6
}
export function moveCounter(board, k, n) {
  const a = board.steps
  if (a[k] === finish || board.winner) return
  a[k] = Math.min(finish, a[k] + n)
  const pos = index(a[k], k)
  const own = k < 2
  let bump = 0
  if (a[k] !== finish && pos % 9 !== 4)
    for (let i = own ? 2 : 0; i < (own ? 4 : 2); i++) {
      if (a[i] !== finish && a[i] > 0 && index(a[i], i) === pos) {
        a[i] = 0
        bump++
      }
    }
  if (a[0] + a[1] === finish * 2) board.winner = 1
  if (a[2] + a[3] === finish * 2) board.winner = 2
  return bump
}
export function playTurn(board, which, random = Math.random) {
  if (board.winner || !board.roll || board.steps[which] === finish) return
  const yours = board.roll,
    hit = moveCounter(board, which, yours)
  board.turns++
  board.roll = 0
  board.note = 'You moved ' + yours + (hit ? ' and sent blue back.' : '.')
  if (board.winner === 1) {
    board.note = 'Both reds are home. You win in ' + board.turns + ' turns.'
    return
  }
  const n = throwShells(random)
  const score = (k) => {
    if (board.steps[k] >= finish) return -1
    const b = { steps: [...board.steps] }
    const captures = moveCounter(b, k, n)
    return (
      4 * captures +
      (b.steps[k] === finish ? 3 : 0) +
      (index(b.steps[k], k) % 9 === 4 ? 0.68 : 0) +
      random()
    )
  }
  const k = score(2) > score(3) ? 2 : 3
  const taken = moveCounter(board, k, n)
  board.note += ' Blue moved ' + n + (taken ? ' and sent red back.' : '.')
  if (board.winner === 2) board.note = 'Blue reached home first. Try another race.'
}

export function gamesCourt({ world, scene, b, start, clocks }) {
  const tile = 0xd39d71,
    cream = 0xffedc5,
    red = 0x9e3221
  function draw(x, z, c) {
    const X = x * square,
      Z = courtZ + z * square
    b.slab.box(X, 0.009, Z, square - 0.018, 0.017, square - 0.018, c)
  }
  for (let i = -5; i <= 5; i++)
    for (let j = -5; j <= 5; j++)
      if (Math.abs(i) < 2 || Math.abs(j) < 2) draw(i, j, (i + j) % 2 ? tile : cream)
  for (let i = 0; i < path.length; i++) {
    const [x, z] = path[i]
    const X = x * square,
      Z = courtZ + z * square
    for (let j = 0; j < 4; j++) {
      const a = j * PI * 0.5
      b.plain.box(X + sin(a) * 0.252, 0.019, Z + cos(a) * 0.252, 0.511, 0.008, 0.016, 0x682711, [
        0,
        a,
        0,
      ])
    }
    if (i % 9 === 4)
      for (const a of [0, 0.25 * PI]) b.plain.box(X, 0.024, Z, 0.287, 0.009, 0.287, red, [0, a, 0])
  }
  for (const a of [0, PI / 4]) b.slab.box(0, 0.023, courtZ, 1.07, 0.014, 1.07, 0x8c3626, [0, a, 0])
  b.gold.cyl(0, 0.036, courtZ, 0.367, 0.376, 0.032, 0xde9c43, 12)
  const counters = []
  for (let i = 0; i < 4; i++) {
    const g = at(scene),
      B = start(g)
    const profile = [
      [0, 0],
      [0.131, 0],
      [0.132, 0.048],
      [0.094, 0.093],
      [0.063, 0.171],
      [0.111, 0.183],
      [0.114, 0.236],
      [0.063, 0.261],
      [0, 0.28],
    ]
    B.plain.add(
      new T.LatheGeometry(
        profile.map((p) => new T.Vector2(...p)),
        24,
      ),
      0,
      0,
      0,
      1,
      1,
      1,
      i < 2 ? 0xd32918 : 0x0846ad,
    )
    B.gold.cyl(0, 0.068, 0, 0.128, 0.116, 0.019, 0xf1b85e, 28)
    B.plain.cyl(0, 0.264, 0, 0.147, 0.147, 0.043, i < 2 ? 0xff2918 : 0x0056e5, 24)
    B.plain.cyl(0, 0.282, 0, 0.095, 0.097, 0.012, 0xfff7e4, 24)
    for (let j = 0; j < (i % 2 ? 2 : 1); j++)
      B.plain.cyl(i % 2 ? j * 0.084 - 0.042 : 0, 0.289, 0, 0.029, 0.03, 0.008, 0x19170f, 10)
    counters.push(g)
  }
  const game = emptyBoard()
  const shells = []
  for (let i = 0; i < 6; i++) {
    const g = at(scene),
      S = start(g)
    S.plain.egg(0, 0, 0, 0.098, 0.064, 0.141, 0xffe0b3, null, 15)
    S.plain.egg(0, 0.063, 0, 0.017, 0.006, 0.104, 0x543527, null, 10)
    for (let j = -5; j <= 5; j++)
      for (const s of [-1, 1]) {
        S.plain.egg(
          s * 0.032,
          0.065 - 0.00093 * j * j,
          j * 0.018,
          0.028,
          0.005,
          0.006,
          0xfff6cc,
          [0, 0.1 * j, 0],
          6,
        )
      }
    shells.push(g)
  }
  function cell(n, k) {
    return n === finish ? [k % 2 ? -0.5 : 0.5, k < 2 ? 0.51 : -0.51] : path[index(n, k)]
  }
  let previous = game.steps,
    from = game.steps,
    moved = -9,
    rolled = -9,
    lastRoll = 0
  clocks.push((t) => {
    const state = world.board || game
    if (state.roll && lastRoll !== state.roll) rolled = t
    lastRoll = state.roll
    if (previous.some((n, i) => state.steps[i] !== n)) {
      moved = world.match && state.turns > 0 ? t : -9
      from = previous
      previous = state.steps.slice()
    }
    shells.forEach((o, i) => {
      o.visible = !!(world.match && state.roll)
      if (!o.visible) return
      const f = clamp((t - rolled - i * 0.035) / 0.49)
      o.position.set(
        1.84 + (i % 3) * 0.41 + 0.086 * sin(i + state.turns),
        0.083 + sin(PI * f) * (0.62 + i * 0.08),
        courtZ + 1.54 + 0.43 * (i % 2) + 0.24 * (1 - f) + 0.081 * cos(state.turns + i * 2),
      )
      o.rotation.set(TAU * f, i * 1.63 + f * 3.7, i >= state.roll ? PI : 0)
    })
    for (const [k, g] of counters.entries()) {
      const n = state.steps[k]
      const a = world.match && state.roll && k < 2 && n < finish ? 0.056 + 0.043 * sin(t * 6 + k) : 0
      const d = from[k] ?? n,
        back = n < d
      const lag = k < 2 !== back ? 0 : 0.54
      const progress = smooth(lag, lag + 0.52, t - moved)
      const s = back ? d : Math.floor(mix(d, n, progress)),
        u = back ? progress : mix(d, n, progress) - s
      const [x, z] = cell(s, k),
        [X, Z] = cell(back ? n : Math.min(n, s + 1), k)
      const lift = (back ? 0.44 : 0.236) * sin(u * PI)
      g.position.set(
        mix(x, X, u) * square + ((k % 2) * 2 - 1) * 0.144,
        0.032 + a + lift,
        courtZ + mix(z, Z, u) * square,
      )
      g.rotation.z = 0.25 * lift
    }
  })
}
