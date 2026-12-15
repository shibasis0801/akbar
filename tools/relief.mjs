import sharp from 'sharp'
const {
  data,
  info: { width: w, height: h },
} = await sharp('public/media/carving.webp')
  .greyscale()
  .blur(1.4)
  .raw()
  .toBuffer({ resolveWithObject: true })
const b = Buffer.alloc(3 * w * h)
for (let y = 0; y < h; y++)
  for (let x = 0; x < w; x++) {
    const i = y * w + x,
      a = (data[i + (x ? -1 : w - 1)] - data[i + (x < w - 1 ? 1 : 1 - w)]) * 0.045,
      c = (data[i + (y < h - 1 ? w : 0)] - data[i - (y ? w : 0)]) * 0.045,
      f = 126 / Math.hypot(1, a, c)
    b[3 * i] = 128 + a * f
    b[3 * i + 1] = 128 + c * f
    b[3 * i + 2] = 128 + f
  }
await sharp(b, { raw: { width: w, height: h, channels: 3 } })
  .webp({ quality: 90 })
  .toFile('public/media/relief.webp')
