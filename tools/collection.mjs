// Optional rebuild. Museum masters stay outside the runtime and repository.
// All image records are linked in the credit roll, including dates and licences.
import sharp from 'sharp'
import { access, mkdir } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
const folder = 'work/collection/'
await mkdir(folder, { recursive: true })
sharp.concurrency(2)
sharp.cache(false)
const met = {
  448183: 'DP231327.jpg',
  445692: 'wb-09.50.1107.JPG',
  452365: 'DP229994.jpg',
  450393: 'DP343598.jpg',
  448524: 'DP18268.jpg',
  448525: 'wb-30.112.31.JPG',
  452624: 'wb-01974.272.1.JPG',
}
async function source(id) {
  const path = folder + id + (met[id] ? '' : '-hi') + '.jpg'
  const url = met[id]
    ? 'https://images.metmuseum.org/CRDImages/is/original/' + met[id]
    : 'https://openaccess-cdn.clevelandart.org/' + id + '/' + id + '_print.jpg'
  try {
    await access(path)
  } catch {
    execFileSync('curl', ['--max-time', '90', '--retry', '2', '-fsSL', url, '-o', path])
  }
  return sharp(path)
}
const save = (art, name) => art.webp({ quality: 87, effort: 5 }).toFile('public/art/' + name + '.webp')
async function piece(id, rect, width, height) {
  const img = await source(id)
  const m = await img.metadata()
  const [x, y, w, h] = rect
  return img
    .extract({
      left: Math.floor(x * m.width),
      top: Math.floor(y * m.height),
      width: Math.floor(w * m.width),
      height: Math.floor(h * m.height),
    })
    .resize(width, height, { fit: 'fill' })
    .modulate({ saturation: 1.24, brightness: 1.07 })
}
// Mirror only the usable field of fragments. Paired edges meet at textile repeats.
async function repeat(name, id, rect, w, h, vertical = true) {
  const field = await piece(id, rect, w, h)
  const copies = []
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < (vertical ? 2 : 1); j++) {
      const a = field.clone()
      const bytes = await a.png().toBuffer()
      copies.push({
        input: await sharp(bytes)
          .flop(i === 1)
          .flip(j === 1)
          .png()
          .toBuffer(),
        left: w * i,
        top: h * j,
      })
    }
  await save(
    sharp({
      create: { width: w * 2, height: h * (vertical ? 2 : 1), channels: 3, background: '#844e40' },
    }).composite(copies),
    name,
  )
}
await repeat('indigo', 445692, [0.204, 0.198, 0.49, 0.596], 672, 848)
await repeat('birds', 452365, [0.109, 0.054, 0.775, 0.868], 896, 1024)
await repeat('vine', 452624, [0.135, 0.727, 0.723, 0.177], 800, 196, false)
await repeat('madder', 448524, [0.171, 0.052, 0.71, 0.835], 488, 528)
await repeat('palmette', 448525, [0.109, 0.103, 0.802, 0.763], 572, 576)
await save(await piece(450393, [0.077, 0.037, 0.841, 0.913], 1192, 3072), 'medallion')
// One atlas for two single studies and an open manuscript with a central fold.
const plates = []
for (const [id, left, top, width] of [
  ['2013.293', 0, 0, 1024],
  ['2013.302.a', 1024, 0, 1024],
  ['1932.36', 0, 1024, 2048],
]) {
  const src = await source(id)
  plates.push({ left, top, input: await src.resize(width, 1024, { fit: 'fill' }).png().toBuffer() })
}
const coinFile = folder + 'rupee.jpg'
try {
  await access(coinFile)
} catch {
  execFileSync('curl', [
    '-fsSL',
    '--max-time',
    '30',
    'https://upload.wikimedia.org/wikipedia/commons/8/88/Silver_Rupee_Akbar.jpg',
    '-o',
    coinFile,
  ])
}
// Whole Harivamsa leaf, including its borders. The frame reveals the painted field.
await save((await source(448183)).resize({ height: 2048, withoutEnlargement: true }), 'govardhan')
await save(sharp(coinFile).extract({ left: 27, top: 28, width: 243, height: 243 }), 'rupee')
await save(
  sharp({ create: { width: 2048, height: 2048, channels: 3, background: '#efce97' } }).composite(
    plates,
  ),
  'folios',
)
