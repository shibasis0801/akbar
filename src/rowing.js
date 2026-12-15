import { clamp, mix, smooth } from './math.js'

export function cross(w, dt, keys, motion) {
  const p = w.player,
    boat = w.boats[0]
  w.pull = (w.pull || 0) * Math.exp(-dt * 1.72)
  const speed = clamp(0.031 + Math.max(0, keys.z) * 0.108 + w.pull * 0.166, 0.02, 0.29)
  w.journey = clamp(w.journey + dt * speed)
  w.stroke = (w.stroke || 0) + dt * (2.6 + Math.min(3.42, speed * 17))
  const z = mix(71.42, 55.18, w.journey)
  w.drift = clamp((w.drift || 0) + keys.x * dt * 1.94, -1.61, 1.61)
  const x = w.drift * (1 - smooth(0.59, 1, w.journey))
  boat.position.set(x, boat.position.y, z)
  p.z = z + 1.54
  p.x = x - 0.118
  p.y = 1.62 + boat.position.y
  p.roll = motion ? boat.rotation.z * 0.52 : 0
  return w.journey >= 1
}
