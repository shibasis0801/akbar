import fs from 'node:fs/promises'
import sharp from 'sharp'
sharp.concurrency(2)
const lib = 'work/Akbar-study-kit/',
  ph = lib + 'PolyHaven/'
for (const [from, n] of [
  ['brass_pot_01', 'brass'],
  ['food_pomegranate_01', 'fruit'],
  ['wicker_basket_01', 'wicker'],
  ['wooden_bowl_01', 'bowl'],
]) {
  const d = ph + from + '/',
    json = JSON.parse(await fs.readFile(d + from + '_1k.gltf'))
  const data = await fs.readFile(d + json.buffers[0].uri)
  json.buffers[0].uri = n + '.bin'
  await fs.writeFile('public/props/' + n + '.bin', data)
  for (let [i, t] of json.images.entries()) {
    const dst = n + i + '.webp'
    await sharp(d + t.uri)
      .resize(n === 'fruit' ? 256 : 512)
      .webp({ quality: 80 })
      .toFile('public/props/' + dst)
    t.uri = dst
    t.mimeType = 'image/webp'
  }
  await fs.writeFile('public/props/' + n + '.gltf', JSON.stringify(json))
}
for (const [from, n] of [
  ['rough_linen', 'linen'],
  ['clay_plaster', 'plaster'],
]) {
  await sharp(ph + from + '/textures/' + from + '_diff_1k.jpg')
    .webp({ quality: 82 })
    .toFile('public/media/' + n + '.webp')
}
for (const [from, n] of [
  ['451959', 'babur'],
  ['448470', 'audience'],
  ['452310', 'carpet'],
  ['448530', 'print'],
  ['assembly', 'debate'],
  ['building', 'building'],
  ['451317', 'horse'],
]) {
  const im = sharp(lib + 'Reference/' + from + '.jpg'),
    { width, height } = await im.metadata()
  if (n === 'print')
    im.extract({
      left: Math.floor(width * 0.48),
      top: Math.floor(height * 0.033),
      width: Math.floor(width * 0.45),
      height: Math.floor(height * 0.736),
    })
  if (n === 'carpet')
    im.extract({
      left: Math.floor(width * 0.038),
      top: Math.floor(height * 0.075),
      width: Math.floor(width * 0.92),
      height: Math.floor(height * 0.87),
    })
  await im
    .resize({ width: 1080, height: 1280, fit: 'inside' })
    .webp({ quality: 87 })
    .toFile('public/art/' + n + '.webp')
}
