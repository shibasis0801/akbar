export const PI = Math.PI,
  TAU = Math.PI * 2,
  sin = Math.sin,
  cos = Math.cos
export const mix = (a, b, t) => a + (b - a) * t
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x))
export const smooth = (a, b, x) => {
  let t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
// The residential precinct continues through the old western boundary.
export function insideCity(x, z) {
  return x <= 51.3 && z >= -42.26 && z <= 50.81 && (x >= -52.9 || (x >= -61.78 && z > 17 && z < 39))
}
// Keep distant roof silhouettes behind the new western enclosure.
export const skylineX = (x, z) => (x < -32 && x > -71 && z > 10 && z < 46 ? -75 + x * 0.11 : x)
export function dice(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
