// Derive release maps directly from the full scans. No texture upsampling.
// The original 8K files come from the study kit's checksummed download list.
import sharp from 'sharp'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFile, mkdir } from 'node:fs/promises'
sharp.concurrency(2)
sharp.cache(false)
const lib = 'work/Akbar-study-kit/PolyHaven/'
const save = async (source, key, q = 86) => {
  const dst = 'public/media/' + key + '.webp'
  const m = await source.webp({ quality: q, effort: 3, smartSubsample: true }).toFile(dst)
  if (m.size > 24 * 1024 * 1024) throw Error('Too large ' + dst)
  console.log(key, m.width, m.height, m.size)
}
const fetchAsset = (url) =>
  execFileSync('curl', ['-fsSL', '--retry', '3', '--max-time', '90', url], {
    maxBuffer: 50 * 1024 ** 2,
  })
async function poly(asset, size, k) {
  const index = JSON.parse(fetchAsset('https://api.polyhaven.com/files/' + asset))
  const rec = index[k][size + 'k'].jpg
  const content = fetchAsset(rec.url)
  if (createHash('md5').update(content).digest('hex') !== rec.md5)
    throw Error('Source checksum ' + asset)
  return sharp(content)
}
await mkdir('public/media', { recursive: true })
if (!process.env.SMALL)
  for (const [name, key] of [
    ['tiles', 'slab'],
    ['wall', 'wall'],
    ['pavement', 'pave'],
  ]) {
    const id = 'red_sandstone_' + name
    if (key !== 'pave')
      for (const [file, tail] of [
        ['diff', ''],
        ['nor_gl', '-n'],
      ]) {
        const map = sharp('work/' + id + '_' + file + '_8k.jpg')
        if (file === 'diff' && key === 'slab') map.linear(2.15, 22)
        await save(map, key + '-8' + tail, tail ? 83 : 84)
      }
    const dir = lib + id + '/textures/' + id + '_'
    const heights = await sharp(dir + 'disp_2k.jpg')
      .extractChannel(0)
      .raw()
      .toBuffer()
    const { data, info } = await sharp(dir + 'arm_2k.jpg')
      .removeAlpha()
      .toColourspace('srgb')
      .raw()
      .toBuffer({ resolveWithObject: true })
    if (info.width * info.height !== heights.length || info.channels !== 3) throw Error(id)
    for (let i = 0; i < heights.length; i++) data[i * 3 + 2] = heights[i]
    await save(sharp(data, { raw: info }), key + '-depth', 90)
  }
if (!process.env.STONE) {
  for (const [asset, s, key] of [
    ['rough_linen', 4, 'muslin'],
    ['weathered_brown_planks', 4, 'timber'],
    ['clay_plaster', 2, 'stucco'],
  ]) {
    for (const k of ['Diffuse', 'nor_gl']) {
      const im = await poly(asset, s, k)
      await save(im, key + (k === 'Diffuse' ? '' : '-n'), 84)
    }
  }
  for (const [from, n] of [
    ['brass_pot_01', 'brass'],
    ['food_pomegranate_01', 'fruit'],
    ['wicker_basket_01', 'wicker'],
    ['wooden_bowl_01', 'bowl'],
  ]) {
    const d = lib + from + '/',
      json = JSON.parse(await readFile(d + from + '_1k.gltf'))
    for (const [i, source] of json.images.entries()) await save(sharp(d + source.uri), n + '-' + i, 88)
  }
  for (const [file, key] of [
    ['451959', 'babur'],
    ['448470', 'audience'],
    ['452310', 'carpet'],
    ['assembly', 'debate'],
    ['building', 'building'],
  ]) {
    const im = sharp('work/Akbar-study-kit/Reference/' + file + '.jpg'),
      { width, height } = await im.metadata()
    if (key === 'carpet') {
      const [x, y, w, h] = [0.038, 0.075, 0.92, 0.87]
      im.extract({
        left: Math.floor(x * width),
        top: Math.floor(y * height),
        width: Math.floor(w * width),
        height: Math.floor(h * height),
      })
    }
    await save(
      im.resize({ width: 4096, height: 4096, fit: 'inside', withoutEnlargement: true }),
      key + '-study',
      91,
    )
  }
}
// Compact, scan-derived fallbacks for constrained GPUs.
for (const name of [
  'timber-n',
  'muslin-n',
  'stucco-n',
  'muslin',
  'timber',
  'slab-depth',
  'pave-depth',
  'wall-depth',
]) {
  await save(
    sharp('public/media/' + name + '.webp').resize({
      width: name.endsWith('-n') || name.endsWith('-depth') ? 512 : 1536,
    }),
    name + '-lite',
    85,
  )
}
