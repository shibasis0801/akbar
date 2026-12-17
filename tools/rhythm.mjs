import assert from 'node:assert/strict'
import { score } from '../src/sound.js'

// Four physical taps can arrive in a single event loop turn with no audio
// device. Neither delivery latency nor the availability of audio sets tempo.
const game = {}
const { tap, tick } = score(game, {})
const play = (stamps) => stamps.map((time) => tap(time))
assert.deepEqual(play([0, 440, 870, 1310]), [false, false, false, true])
assert.equal(game.pulses, 4)
tick(0)
assert.equal(game.pulses, 0)
assert.deepEqual(play([4230, 4250, 4270, 4280]), [false, false, false, false])
assert.deepEqual(play([8000, 8310, 9030, 9410]), [false, false, false, false])
assert.deepEqual(play([14100, 14600, 15100, 15600]), [false, false, false, true])
console.log('Singer timing passed without an active audio device.')
