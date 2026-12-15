// Regenerate the intermediate textures from the full scans already in the game.
// Small enough for the phone path, including the normal maps. Run once when a scan changes.
import sharp from 'sharp'
sharp.cache(false)
sharp.concurrency(2)
const folder = 'public/media/'
for (const name of ['pave', 'slab', 'wall']) {
  for (const suffix of ['', '-n']) {
    const file = name + (name === 'pave' ? '' : '-8') + suffix
    const info = await sharp(folder + file + '.webp')
      .resize(2048)
      .webp({ quality: suffix ? 87 : 83, effort: 5 })
      .toFile(folder + name + suffix + '-fine.webp')
    console.log(file, info.size)
  }
}

// Isolate the tool marks and mineral grain INSIDE one flagstone. Remove broad
// lighting, retaining local colour in B and the matching tangent normal in RG.
// Crossfade all four wrapped corners so neither mortar nor a seam repeats.
const side = 768,
  overlap = 160,
  w = side + overlap
const crop = { left: 1080, top: 2630, width: w, height: w }
const tile = await sharp(folder + 'slab-8.webp')
  .extract(crop)
  .greyscale()
  .raw()
  .toBuffer()
const normal = await sharp(folder + 'slab-8-n.webp')
  .extract(crop)
  .removeAlpha()
  .raw()
  .toBuffer()
const blurred = await sharp(tile, { raw: { width: w, height: w, channels: 1 } })
  .blur(6)
  .greyscale()
  .raw()
  .toBuffer()
const packed = Buffer.alloc(side * side * 3)
const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)))
const weight = (x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, x / overlap))
for (let y = 0; y < side; y++)
  for (let x = 0; x < side; x++) {
    const i = (y * side + x) * 3
    let nx = 0,
      ny = 0,
      l = 0
    for (let dy = 0; dy < 2; dy++)
      for (let dx = 0; dx < 2; dx++) {
        const f = (dx ? 1 - weight(x) : weight(x)) * (dy ? 1 - weight(y) : weight(y))
        if (!f) continue
        const j = (y + dy * side) * w + x + dx * side
        nx += f * (normal[3 * j] - 128)
        ny += f * (normal[3 * j + 1] - 128)
        l += f * (tile[j] - blurred[j])
      }
    packed[i] = clamp(128 + nx * 2.5)
    packed[i + 1] = clamp(128 + ny * 2.5)
    packed[i + 2] = clamp(128 + l * 4)
  }
await sharp(packed, { raw: { width: side, height: side, channels: 3 } })
  .webp({ quality: 90 })
  .toFile(folder + 'toolmarks.webp')
