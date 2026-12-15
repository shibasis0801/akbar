// The device's own sense of which way is up and how it is turning. One
// reading serves three uses: which way round to draw the picture when the
// device is held upright, steering by tilting, and looking by turning the
// device. Only the orientation event is read, because its three angles mean
// the same in every browser, which the raw turning rates do not.
const handheld =
  typeof document !== 'undefined' && document.documentElement.classList.contains('handheld')
let shell
try {
  shell = parent.sikriShell
} catch {}
const turned = () =>
  ((screen.orientation?.angle ?? window.orientation ?? 0) + (shell?.angle() || 0) + 360) % 360
export const offered = handheld && typeof DeviceOrientationEvent !== 'undefined'
export const motionDefault = offered && typeof DeviceOrientationEvent.requestPermission !== 'function'
import { attitude, turnBetween, across, lean, upright } from './attitude.js'
const { asin, abs, sign, min, max, hypot, exp } = Math,
  RAD = Math.PI / 180
export function motion({ look, options }) {
  const state = {
    // Whether the device offers the reading at all, and whether it has arrived.
    offered,
    live: false,
    refused: false,
    get look() {
      return options.motionLook
    },
    get steer() {
      return options.tiltSteer
    },
    // Steering from tilt, -1 to 1, and whether looking by turning is wanted now.
    tilt: 0,
    looking: false,
    steering: false,
    sync() {
      if (!state.look && !state.steer) {
        stop()
        return Promise.resolve(true)
      }
      return ask()
    },
    ask,
    stop,
  }
  let last = null,
    stamp = 0,
    listening = false,
    os = 0,
    eased = 0
  function read(e) {
    if (e.beta == null || e.gamma == null) return
    // Without a compass or a gyroscope there is no heading, only which way is down.
    const turns = e.alpha != null
    const now = attitude(turns ? e.alpha : 0, e.beta, e.gamma),
      up = [now[6], now[7], now[8]],
      t = e.timeStamp || performance.now()
    state.live = true
    const angle = turned()
    // Level is no tilt. A few degrees either way are left free, and a quarter
    // of a right angle is full helm.
    const side = asin(max(-1, min(1, lean(up, angle)))) / RAD,
      free = 3.5,
      full = 24
    const want =
      state.steering && state.steer
        ? sign(side) * min(1, max(0, (abs(side) - free) / (full - free)))
        : 0
    // A hand is never quite still, so the helm follows the tilt a moment behind it.
    eased += (want - eased) * (1 - exp(-min(0.25, max(0, (t - stamp) / 1000)) / 0.06))
    state.tilt = abs(eased) < 1e-3 && !want ? (eased = 0) : eased
    if (shell) {
      os = screen.orientation?.angle ?? (typeof orientation === 'number' ? orientation : 0)
      const quarter = upright(up, os, shell.facing())
      if (quarter !== null && shell.angle()) shell.face(quarter)
    }
    if (turns && last && t - stamp < 250 && state.looking && state.look) {
      const w = turnBetween(last, now),
        size = hypot(w[0], w[1], w[2])
      // A hand at rest still trembles. Leave that out, and anything too large
      // to be one reading's worth of turning.
      if (size > 0.00012 && size < 0.35) {
        const keep = min(1, (size - 0.00012) / 0.0004),
          [x, y] = across(angle)
        // To the right about the world's own upright, and up about the picture's width.
        look(-(w[0] * up[0] + w[1] * up[1] + w[2] * up[2]) * keep, (w[0] * x + w[1] * y) * keep)
      }
    }
    last = turns ? now : null
    stamp = t
  }
  // iOS asks the player, and only from a tap. Elsewhere there is nothing to ask.
  async function ask() {
    if (!state.offered || listening) return listening
    try {
      const need = DeviceOrientationEvent.requestPermission
      if (typeof need === 'function' && (await need.call(DeviceOrientationEvent)) !== 'granted') {
        state.refused = true
        return false
      }
    } catch {
      state.refused = true
      return false
    }
    state.refused = false
    listening = true
    last = null
    addEventListener('deviceorientation', read)
    return true
  }
  function stop() {
    if (!listening) return
    listening = state.live = false
    last = null
    state.tilt = eased = 0
    removeEventListener('deviceorientation', read)
  }
  const reset = () => {
    last = null
    state.tilt = eased = stamp = 0
  }
  document.addEventListener('visibilitychange', reset)
  document.documentElement.addEventListener('stagechange', reset)
  return state
}
