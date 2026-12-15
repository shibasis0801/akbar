import sharp from 'sharp'
import { gzipSync, gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { strides, unpackModels } from '../src/people/archive.js'
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { maps, surfaceURL } from '../src/surfaces.js'

sharp.concurrency(2)
async function emit(label, ext, bytes) {
  const digest = createHash('sha256').update(bytes).digest('hex').slice(0, 16)
  const url = '/' + label + '-' + digest + '.' + ext
  await writeFile('dist' + url, bytes)
  console.log(url, bytes.length, 'bytes')
  return url
}

// Keep the original binary imports for modelling tools. Browsers use one
// independently cached archive and can decompress it without an extra library.
async function characters() {
  const original = {},
    parts = []
  for (const [name, stride] of Object.entries(strides)) {
    const bytes = (original[name] = await readFile('src/people/' + name + '.bin'))
    const part = Buffer.alloc(4 + ((bytes.length + 3) & ~3))
    part.writeUInt32LE(bytes.length)
    bytes.copy(part, 4)
    if (stride) {
      assert.equal(bytes.length % 2, 0)
      const words = new Uint16Array(part.buffer, 4, bytes.length / 2)
      for (let i = words.length - 1; i >= stride; i--) words[i] -= words[i - stride]
    }
    parts.push(part)
  }
  const raw = Buffer.concat(parts)
  const gzip = gzipSync(raw, { level: 9 })
  const unpacked = unpackModels(Uint8Array.from(gunzipSync(gzip)).buffer)
  for (const key in original) assert.ok(original[key].equals(unpacked[key]), key)
  return { people: await emit('people', 'bin', gzip), fallback: await emit('people-raw', 'bin', raw) }
}

// One small, versioned download covers every surface in the first frame.
// An unmodified entry never needs another download during the base pass.
export async function opening() {
  // The first paint on a slow link already has the light and colour of the
  // court. The sharp loading frame and the live camera use the same composition.
  const backdrop = (
    await sharp('public/art/court.jpg').resize(160).blur(2).webp({ quality: 70 }).toBuffer()
  ).toString('base64')
  const poster = await emit(
    'court',
    'webp',
    await sharp('public/art/court.jpg')
      .resize({ width: 1920, withoutEnlargement: true })
      .webp({ quality: 84 })
      .toBuffer(),
  )
  const width = {
    sky: 1792,
    faces: 1536,
    tree: 768,
    wood: 640,
    weave: 640,
    linen: 768,
    print: 640,
    carpet: 512,
    carve: 640,
    carveN: 480,
    pave: 704,
    paveN: 512,
    slab: 768,
    slabN: 576,
    wall: 640,
    wallN: 512,
    facePaint: 512,
    faceN: 512,
    grain: 384,
    indigo: 192,
    birds: 192,
    vine: 176,
    madder: 224,
    palmette: 240,
    medallion: 144,
    folios: 144,
    govardhan: 144,
  }
  const chunks = []
  for (const [key, url] of Object.entries(maps)) {
    const data = await readFile('public' + surfaceURL(url))
    const edge = width[key] || (url.startsWith('/art/') ? 256 : 384)
    const resized =
      data.length < 36000
        ? data
        : await sharp(data)
            .resize(edge, edge, { fit: 'inside', withoutEnlargement: true })
            .webp({ quality: key.endsWith('N') ? 85 : 79, effort: 4 })
            .toBuffer()
    const full = resized.length >= data.length
    const bytes = full ? data : resized
    // Signed little-endian byte length. A negative length means original resolution.
    const header = Buffer.alloc(4)
    header.writeInt32LE(full ? -bytes.length : bytes.length)
    chunks.push(header, bytes)
  }
  const pack = await emit('opening', 'bin', Buffer.concat(chunks))
  return { poster, backdrop, pack, ...(await characters()) }
}
