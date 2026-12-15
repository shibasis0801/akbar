import sharp from 'sharp'

// Patina from the unornamented wall of the CC0 brass vessel already in the game.
// Preserve the matching normal and change its sign across mirrored seams.
const w = 752,
  h = 144,
  crop = { left: 127, top: 609, width: w, height: h }
const raw = (i) =>
  sharp('public/media/brass-' + i + '.webp')
    .extract(crop)
    .removeAlpha()
    .raw()
    .toBuffer()
const norm = await raw(0),
  color = await raw(1)
const output = Buffer.alloc(w * h * 12)
const byte = (n) => Math.round(Math.min(255, Math.max(n, 0)))
for (let y = 0; y < 2 * h; y++)
  for (let x = 0; x < 2 * w; x++) {
    const u = x < w ? x : 2 * w - 1 - x,
      v = y < h ? y : 2 * h - 1 - y
    const a = (u + v * w) * 3,
      b = (x + y * w * 2) * 3
    const brightness = color[a] * 0.3 + color[a + 1] * 0.6 + color[a + 2] * 0.1
    output[b] = byte(128 + (norm[a] - 128) * (x < w ? 4 : -4))
    output[b + 1] = byte(128 + (norm[a + 1] - 128) * (y < h ? 4 : -4))
    output[b + 2] = byte(128 + (brightness - 142) * 2.2)
  }
await sharp(output, { raw: { width: w * 2, height: h * 2, channels: 3 } })
  .webp({ quality: 90 })
  .toFile('public/media/patina.webp')
