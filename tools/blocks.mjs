// Optional direct-upload mip chains for ASTC GPUs. Requires Arm astcenc 5.7.1.
import sharp from 'sharp'
import { execFileSync } from 'node:child_process'
import { readFile, writeFile, rm, mkdir } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { strict as assert } from 'node:assert'
sharp.concurrency(2)
sharp.cache(false)
const encoder = process.env.ASTCENC || 'work/encoder/bin/astcenc'
const folder = 'public/media/blocks/'
await mkdir(folder, { recursive: true })
const jobs = [
  'wall-8',
  'wall-8-n',
  'pave',
  'pave-n',
  'slab-8',
  'slab-8-n',
  'muslin',
  'muslin-n',
  'timber',
  'timber-n',
  'babur-study',
  'audience-study',
  'carpet-study',
  'debate-study',
  'building-study',
]
const tmp = 'work/block-mip'
try {
  for (const name of jobs) {
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(name)) continue
    const source = 'public/media/' + name + '.webp'
    const linear = name.endsWith('-n')
    const { width, height } = await sharp(source).metadata()
    const block = width === 8192 ? 8 : 6
    const start = Date.now()
    let w = width,
      h = height
    const head = Buffer.alloc(8)
    head.writeUInt16LE(w, 0)
    head.writeUInt16LE(h, 2)
    head[4] = block
    head[5] = +linear
    const buffers = [head]
    // Material files use the game's colour grade. Preserve the exact image bounds.
    let pixels = await sharp(source).removeAlpha().raw().toBuffer()
    for (;;) {
      const img = sharp(pixels, { raw: { width: w, height: h, channels: 3 } })
      await img
        .clone()
        .png({ compressionLevel: 0 })
        .toFile(tmp + '.png')
      execFileSync(encoder, [
        linear ? '-cl' : '-cs',
        tmp + '.png',
        tmp + '.astc',
        block + 'x' + block,
        '-fast',
        '-yflip',
        '-j',
        '2',
        '-silent',
      ])
      const level = (await readFile(tmp + '.astc')).subarray(16)
      assert.equal(level.length, 16 * Math.ceil(w / block) * Math.ceil(h / block))
      buffers.push(level)
      if (w === 1 && h === 1) break
      w = Math.max(1, w >> 1)
      h = Math.max(1, h >> 1)
      const next = img.resize(w, h, { fit: 'fill', kernel: sharp.kernel.lanczos2 })
      if (!linear) next.gamma()
      pixels = await next.raw().toBuffer()
    }
    const bytes = Buffer.concat(buffers)
    const gz = gzipSync(bytes, { level: 3 })
    assert.ok(gz.length < 24 * 1024 ** 2)
    await writeFile(folder + name + '.bin', gz)
    console.log(name, width, height, bytes.length, gz.length, Date.now() - start)
  }
} finally {
  for (const ext of ['.png', '.astc']) await rm(tmp + ext, { force: true })
}
