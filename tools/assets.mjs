// Build the redistributable texture set from the verified 8K sandstone sources.
import sharp from 'sharp'
sharp.concurrency(2)
for (const [from, name] of [
  ['pavement', 'pave'],
  ['wall', 'wall'],
  ['tiles', 'slab'],
]) {
  for (const [type, suffix] of [
    ['diff', ''],
    ['nor_gl', '-n'],
  ]) {
    const file = 'work/red_sandstone_' + from + '_' + type + '_8k.jpg'
    for (const scale of [1024, from === 'pavement' ? 8192 : 4096]) {
      let img = sharp(file).resize(scale)
      if (type === 'diff' && from === 'tiles') img = img.linear(2.15, 22)
      if (type === 'diff' && from === 'pavement') img = img.linear(1.33, 17)
      const target = 'public/media/' + name + suffix + (scale === 1024 ? '_sm' : '') + '.webp'
      await img
        .webp({ quality: scale === 1024 ? 81 : from === 'pavement' ? 77 : 85, effort: 2 })
        .toFile(target)
      console.log(target)
    }
  }
}
