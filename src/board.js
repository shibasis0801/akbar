import { PI, cos, sin } from './math.js'

// Short, invented two-player rules. The court's paving doubles as the board.
// The four outside edges connect round the centre. Both players walk the same
// track, racing home from opposite arms. A star protects its occupant.
export const courtZ = -21.31,
  square = 0.57
export const path = []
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
export const finish = path.length
export const index = (step, k) => (step + (k >= 2 ? finish / 2 : 0)) % finish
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
