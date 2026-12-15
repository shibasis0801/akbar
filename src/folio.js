import { dice, clamp } from './math.js'
const W = 1320,
  H = 1680,
  crops = [
    [3, 10, 568, 580],
    [615, 5, 632, 580],
    [103, 591, 361, 660],
    [520, 680, 734, 538],
  ]
const panels = ['#184959', '#832b25', '#273964', '#4a5b39', '#172359', '#bc6711', '#bf4416']
const images = {}
export async function paintings() {
  for (const src of ['figures', 'print']) {
    if (images[src]) continue
    const img = new Image()
    img.src = '/art/' + src + '.webp'
    await img.decode()
    images[src] = img
  }
}
export const saveImage = (canvas, name, format = 'image/png') =>
  canvas.toBlob(
    (blob) => {
      if (!blob) return
      const a = document.createElement('a'),
        url = URL.createObjectURL(blob)
      a.download = name
      a.href = url
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 4000)
    },
    format,
    0.955,
  )
function paper(w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return canvas
}
// Pigment separations and an ink contour computed from the player's view.
export function study(frame) {
  const w = 1080,
    h = Math.round((frame.height / frame.width) * w)
  const pic = paper(w, h),
    ctx = pic.getContext('2d')
  ctx.filter = 'saturate(125%) contrast(95%) blur(0.75px)'
  ctx.drawImage(frame, 0, 0, w, h)
  ctx.filter = 'none'
  const pixels = ctx.getImageData(0, 0, w, h),
    a = pixels.data,
    b = new Uint8Array(a.length / 4)
  const rand = dice(64)
  for (let i = 0; i < b.length; i++)
    b[i] = 0.251 * a[4 * i] + 0.604 * a[4 * i + 1] + 0.145 * a[4 * i + 2]
  for (let i = 0; i < b.length; i++) {
    const k = i * 4,
      edge = Math.max(Math.abs(b[i] - (b[i + 1] || b[i])), Math.abs(b[i] - (b[i + w] || b[i])))
    const ink = 1 - 0.54 * clamp((edge - 6) / 46),
      grain = (rand() - 0.5) * 13
    for (let j = 0; j < 3; j++) {
      let q = a[k + j]
      const wash = 0.54 * q + 0.46 * Math.round(q / 28) * 28
      a[k + j] = (0.76 * wash + [59, 46, 30][j]) * ink + grain
    }
  }
  ctx.putImageData(pixels, 0, 0)
  return pic.toDataURL('image/jpeg', 0.91)
}
export async function compose(canvas, art, onChange) {
  await paintings()
  const source = new Image()
  source.src = art.url
  await source.decode()
  const paperLayer = paper(W, H),
    ctx = paperLayer.getContext('2d')
  const rand = dice(7091)
  const grad = ctx.createLinearGradient(0, 0, W, H)
  for (const [i, c] of [
    [0, '#be8957'],
    [0.18, '#eed090'],
    [0.57, '#f4d89d'],
    [1, '#ce965d'],
  ])
    grad.addColorStop(i, c)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, W, H)
  const paperData = ctx.getImageData(0, 0, W, H)
  for (let i = 0; i < paperData.data.length; i += 4) {
    const v = (rand() - 0.5) * 21
    for (let j = 0; j < 3; j++) paperData.data[i + j] += v
  }
  ctx.putImageData(paperData, 0, 0)
  canvas.width = W
  canvas.height = H
  const d = canvas.getContext('2d')
  let gold = '#d6ad63',
    grain = '#f4d78e'
  const ink = '#481d13'
  const box = (x, y, w, h, c) => {
    d.fillStyle = c
    d.fillRect(x, y, w, h)
  }
  function outline(i, c, l) {
    d.strokeStyle = c
    d.lineWidth = l
    d.strokeRect(i, i, W - i * 2, H - i * 2)
  }
  function petal(x, y, s, tone) {
    d.save()
    d.translate(x, y)
    d.scale(s, s)
    d.lineWidth = 1
    d.strokeStyle = grain
    for (let j = 0; j < 8; j++) {
      d.rotate(Math.PI / 4)
      d.beginPath()
      d.moveTo(0, 0)
      d.bezierCurveTo(8, -6, 8, -12, 0, -19)
      d.bezierCurveTo(-8, -12, -8, -6, 0, 0)
      d.fillStyle = j % 2 ? tone : '#8e3925'
      d.fill()
      d.stroke()
    }
    d.fillStyle = grain
    d.beginPath()
    d.arc(0, 0, 4, 0, 7)
    d.fill()
    d.restore()
  }
  function subject(k, x, y, h) {
    const [sx, sy, sw, sh] = crops[k],
      w = (h * sw) / sh
    d.drawImage(images.figures, sx, sy, sw, sh, x - w / 2, y - h, w, h)
  }
  function draw() {
    const blue = panels[art.palette || 0]
    gold = art.silver ? '#aab7c1' : '#d6ad63'
    grain = art.silver ? '#f0f0e4' : '#f4d78e'
    d.drawImage(paperLayer, 0, 0)
    outline(38, ink, 2)
    outline(44, ink, 1)
    outline(52, gold, 6)
    for (let side = 0; side < 2; side++)
      for (let i = 0; i < 18; i++) {
        const x = 81 + side * (W - 162),
          y = 119 + i * 84
        petal(x, y, 0.88, blue)
        if (i < 17) petal(x, y + 42, 0.45, ink)
      }
    for (let i = 0; i < 12; i++) for (const y of [81, H - 81]) petal(135 + i * 95, y, 0.84, blue)
    if (art.pearls) {
      const pearl = (x, y) => {
        const tone = d.createRadialGradient(x - 1.6, y - 1.6, 0.6, x, y, 5)
        tone.addColorStop(0, '#fffdf1')
        tone.addColorStop(0.55, '#f9eac3')
        tone.addColorStop(0.86, '#b29573')
        tone.addColorStop(1, ink)
        d.fillStyle = tone
        d.beginPath()
        d.arc(x, y, 5, 0, Math.PI * 2)
        d.fill()
      }
      for (const side of [41, W - 41]) for (let y = 41; y < H - 41; y += 12) pearl(side, y)
      for (const side of [41, H - 41]) for (let x = 53; x < W - 41; x += 12) pearl(x, side)
    }
    outline(113, ink, 4)
    outline(121, grain, 9)
    box(125, 125, W - 250, H - 250, blue)
    for (let x = 147; x < W - 137; x += 27) for (let y of [144, H - 144]) petal(x, y, 0.51, gold)
    for (let y = 166; y < H - 145; y += 28) for (let x of [144, W - 144]) petal(x, y, 0.48, gold)
    outline(159, gold, 5)
    outline(165, grain, 2)
    box(171, 171, W - 342, H - 342, '#edd197')
    d.save()
    d.beginPath()
    d.rect(181, 181, 958, 1150)
    d.clip()
    // Raise the horizon like the stacked perspectives of a workshop page.
    const x = 181,
      y = 181,
      w = 958,
      h = 1150
    const width = source.width,
      height = source.height
    const areaHeight = art.layout === 1 ? h * 0.68 : h,
      scale = Math.max(w / width, areaHeight / height)
    const shift = art.crop ?? 0.5
    d.drawImage(
      source,
      x - (width * scale - w) * shift,
      y + (areaHeight - height * scale) * 0.54,
      width * scale,
      height * scale,
    )
    if (art.layout === 1) {
      box(x, y + areaHeight - 15, w, 300, '#cf8552')
      for (let j = 0; j < 7; j++) {
        for (let i = -1; i < 8; i++) {
          const a = x + 160 * i + (j % 2) * 80,
            b = y + areaHeight + j * 50
          box(a, b, 158, 48, (i + j) % 2 ? '#eabb80' : '#eab37d')
          petal(a + 80, b + 24, 0.6, blue)
        }
      }
      box(x, y + areaHeight - 10, w, 12, blue)
    }
    d.globalCompositeOperation = 'soft-light'
    d.globalAlpha = 0.38
    d.drawImage(paperLayer, 0, 0)
    d.globalAlpha = 1
    d.globalCompositeOperation = 'source-over'
    if (art.border) {
      for (let i = 0; i < 12; i++)
        d.drawImage(
          images.print,
          0,
          images.print.height * 0.53,
          images.print.width,
          images.print.height * 0.45,
          x + i * 80,
          y + h - 51,
          81,
          51,
        )
    }
    if (art.gild) {
      const goldDust = dice(741)
      for (let j = 0; j < 1720; j++) {
        const u = goldDust(),
          v = goldDust() ** 3
        const a = j % 2 ? x + w * u : x + (j % 4 ? w - v * 46 : v * 46)
        const b = j % 2 ? y + (j % 4 === 1 ? h - v * 95 : v * 89) : y + h * u
        const d = 0.7 + goldDust() * 3.25
        box(a, b, d, d * 0.73, j % 3 ? '#e0b157' : '#fee7a7')
      }
    }
    if (art.subject >= 0) subject(art.subject, art.x, art.y, art.scale)
    if (art.signed && art.subject !== 0) subject(0, art.x >= 670 ? 307 : 1001, 1280, 205)
    d.restore()
    d.strokeStyle = ink
    d.lineWidth = 3
    d.strokeRect(181, 181, 958, 1150)
    d.textAlign = 'center'
    d.fillStyle = ink
    d.font = '500 44px Book'
    d.fillText(art.place + '  ·  ' + art.hour, W / 2, 1399, 875)
    d.fillStyle = '#922925'
    d.font = 'italic 34px Book'
    d.fillText(
      art.signed
        ? 'Design by ' + (art.name.trim() || 'the apprentice') + '     ·     Colour by Zohra'
        : 'From the imperial workshop of Sikri',
      W / 2,
      1457,
      844,
    )
    petal(236, 1423, 1.5, blue)
    petal(W - 236, 1423, 1.5, blue)
  }
  draw()
  function drag(e) {
    if (art.signed) return
    const q = canvas.getBoundingClientRect()
    art.x = clamp(((e.clientX - q.x) / q.width) * W, 240, 1090)
    art.y = clamp(((e.clientY - q.y) / q.height) * H + art.scale * 0.5, art.scale + 146, 1321)
    draw()
  }
  canvas.onpointerdown = (e) => {
    if (!art.signed) {
      canvas.setPointerCapture(e.pointerId)
      drag(e)
    }
  }
  canvas.onpointermove = (e) => {
    if (canvas.hasPointerCapture(e.pointerId)) drag(e)
  }
  canvas.onpointerup = onChange
  return draw
}
