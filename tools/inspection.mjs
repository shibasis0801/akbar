// Fixed camera tests in the live scene. Keep the time, lens and blocking reproducible.
import { serve } from './serve.mjs'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const tag = process.env.TAG || 'detail'
await mkdir('work', { recursive: true })
const srv = await serve()
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-gpu', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])],
})
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const issues = []
  p.on('pageerror', (e) => {
    console.error(e)
    issues.push(e.message)
  })
  p.on('console', (m) => {
    if (['warning', 'error'].includes(m.type())) console.log(m.type(), m.text().slice(0, 1500))
    if (m.type() === 'error') issues.push(m.text())
  })
  await p.goto('http://127.0.0.1:' + srv.address().port)
  await p.waitForSelector('#title.live')
  await p.evaluate(() => (sikri.options.quality = '3840'))
  await p.click('#begin')
  await p.waitForSelector('#hud')
  if (!process.env.BASE_ONLY) await p.waitForFunction(() => sikri.world.high, null, { timeout: 90000 })
  await p.keyboard.press('q')
  console.log(
    await p.evaluate(() => {
      const { world: w, engine: e } = sikri,
        gl = e.renderer.getContext(),
        report = {}
      e.scene.traverse((o) => {
        if (o.name.includes('Costume ')) report[o.name] = o.geometry.index.count / 3
      })
      const { renderer: r } = e
      Object.assign(w, { preview: null, photo: true, journey: 1, hour: 0.27 })
      return [
        r.capabilities.maxTextures,
        gl.getSupportedExtensions().filter((s) => s.includes('compressed')),
        report,
        r.info.memory,
      ]
    }),
  )
  for (const [name, k, dist, zoom, y, angle, hour, x = 6, z = 16, t = 4.27] of [
    ['artisan', 'printer', 1.15, 3.8, 1.575, -2.92, 0.35],
    ['weaver', 'dyer', 1.18, 3.65, 1.585, -3.29, 0.37],
    ['reader', 'reader', 1.19, 3.7, 1.562, -2.9, 0.37],
    ['trader', 'attendant', 1.26, 3.3, 1.59, 2.8, 0.21],
    ['coat', 'cashier', 1.6, 1.8, 1.314, 3.25, 0.29],
    ['tailor', 'printer', 3, 1.69, 1.13, 3.11, 0.23],
    ['distance', 'printer', 7.2, 4.5, 1.14, 3.11, 0.23],
    ['carving', '', 0, 1.37, 1.59, 0.038, 0.28, 4.85, 32.47],
    ['pavers', '', -0.884, 1.13, 1.5, 1.42, 0.28, 3.2, 16.5],
    ['wood', '', -0.32, 1, 1.53, 0.4, 0.16, -0.4, 48.4],
    ['silver', '', -0.56, 1.2, 1.59, -0.2, 0.28, -10.11, 34.77],
    ['spice', '', -0.37, 1, 1.59, -1.52, 0.22, 2.17, 32.71],
    ['jeweller', '', -0.52, 1.08, 1.59, 1.56, 0.32, -2.39, 32.32],
    ['studio', '', -0.64, 1.1, 1.61, 3.11, 0.31, 14.15, 24.22],
    ['portal', '', 0.263, 1, 1.64, Math.PI / 2, 0.22, -31.85, 28],
    ['courtHigh', '', -0.38, 1.04, 6.61, 1.039, 0.34, -43.8, 33.7],
    ['courtAngle', '', 0.106, 1, 1.64, 1.14, 0.26, -44.4, 31.35],
    ['palace', '', 0.106, 1, 1.64, 1.406, 0.26, -44.07, 29.25],
    ['tiles', '', 0.28, 1, 1.64, 0.28, 0.26, -46.2, 32.4],
    ['west', '', 0.055, 1.03, 1.64, Math.PI / 2, 0.23, -54.23, 28],
    ['shrine', '', -0.07, 1.05, 1.64, Math.PI / 2, 0.25, -58.48, 28],
    ['lamps', '', -0.09, 1.04, 1.64, Math.PI / 2, 0.93, -58.93, 28],
    ['holi', '', -0.11, 1.05, 1.64, Math.PI / 2, 0.22, -6.79, 21.98],
    ['glaze', '', -0.187, 1.2, 8.76, 0.622, 0.337, -45.1, 24.34],
    ['gate', '', 0.274, 1.24, 1.63, 0, 0.25, 0, 38.2],
    ['pillars', '', 0.24, 1, 1.64, -0.48, 0.35, -28.2, -15.8],
    ['bridge', '', -0.55, 1.15, 1.55, 0.06, 0.29, 0.3, 13.45],
    ['bazaar', '', 0.022, 1.05, 1.6, 0.1, 0.22, 0.8, 45],
    ['block', '', -0.43, 1.12, 1.55, 1.53, 0.33, -2.32, 37.3],
    ['books', '', -0.68, 1.11, 1.56, -0.23, 0.3, 12.56, 22.68],
    ['street', '', 0.08, 1, 1.57, -1.32, 0.28, 1.43, 40.14],
    ['court', '', 0.046, 1, 1.58, 0.845, 0.308, 12, 14.92],
  ]) {
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(name)) continue
    const data = await p.evaluate(
      ({ k, dist, zoom, y, angle, hour, x, z, t }) => {
        const { world: w, engine: e } = sikri,
          player = w.player
        w.hour = hour
        w.zoom = zoom
        let actor, old
        if (k) {
          actor = w.people[k]
          old = { ...actor }
          Object.assign(actor, { x, z, a: angle, scale: 1, loop: 'stand' })
          Object.assign(player, {
            x: x - Math.sin(angle) * dist,
            z: z - Math.cos(angle) * dist,
            y,
            yaw: angle + Math.PI,
            pitch: 0,
            roll: 0,
          })
        } else Object.assign(player, { x, z, y, yaw: angle, pitch: dist, roll: 0 })
        e.draw(t, 0, true)
        const c = document.createElement('canvas')
        c.width = 1560
        c.height = 975
        const ctx = c.getContext('2d')
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(document.querySelector('#game'), 0, 0, c.width, c.height)
        if (k) Object.assign(actor, old)
        return c.toDataURL('image/jpeg', 0.976).split(',')[1]
      },
      { k, dist, zoom, y, angle, hour, x, z, t },
    )
    await (
      await import('node:fs/promises')
    ).writeFile('work/' + tag + '-' + name + '.jpg', Buffer.from(data, 'base64'))
  }
  assert.deepEqual(issues, [])
} finally {
  await browser.close()
  srv.close()
}
