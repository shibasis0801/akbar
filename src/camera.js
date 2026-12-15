import { sin, cos, clamp } from './geometry.js'

// Each lens looks through the same buildings, water and crowd used in play.
// The shore entrance starts in the morning. The other doors enter at the hour shown.
export const views = [
  {
    i: 4,
    time: 'Sunset',
    hour: 0.805,
    point: [11.8, 4.35, 14.13],
    yaw: 0.934,
    pitch: 0.016,
    fov: 45,
  },
  {
    i: 1,
    time: 'Morning',
    hour: 0.234,
    point: [-0.79, 1.93, 43.84],
    yaw: -0.031,
    pitch: 0.206,
    fov: 60,
  },
  {
    i: 9,
    time: 'Afternoon',
    hour: 0.545,
    point: [-23.49, 18.2, -21.66],
    yaw: -2.372,
    pitch: -0.333,
    fov: 52,
  },
  {
    i: 6,
    time: 'Lamplight',
    hour: 0.908,
    point: [-1.31, 1.883, -30.14],
    yaw: 0.518,
    pitch: 0.116,
    fov: 60,
  },
  {
    i: 0,
    time: 'Dawn',
    hour: 0.024,
    point: [-3.86, 2.09, 64.5],
    yaw: -0.213,
    pitch: 0.128,
    fov: 49,
  },
]
export function shot(w, index, t = 0) {
  const preset = views[index],
    [x, y, z] = preset.point
  const phase = t * 0.117,
    offset = (index === 0 ? 1.36 : index === 4 ? 0.98 : 0.26) * sin(phase)
  w.preview = {
    x: x + offset * cos(preset.yaw),
    y: y + 0.091 * sin(phase * 0.73),
    z: z - offset * sin(preset.yaw),
    yaw: preset.yaw + 0.022 * sin(phase),
    pitch: preset.pitch,
    fov: preset.fov,
  }
  w.hour = preset.hour
}
export function fly(w, keys, dt) {
  const p = w.player,
    speed = dt * (keys.run ? 11 : 3.65)
  const a = keys.z * cos(p.pitch)
  p.x = clamp(p.x + speed * (keys.x * cos(p.yaw) - a * sin(p.yaw)), -55, 53)
  p.z = clamp(p.z + speed * (-keys.x * sin(p.yaw) - a * cos(p.yaw)), -45, 76)
  p.y = clamp(p.y + speed * (keys.z * sin(p.pitch) + keys.up), -0.26, 36)
}
export function lens(camera, w, p) {
  let base = 63
  if (w.preview) base = p.fov
  else if (w.photo) base /= w.zoom
  else if (!w.weigh && w.focus) base /= w.focus
  if (camera.fov !== base) {
    camera.fov = base
    camera.updateProjectionMatrix()
  }
}
