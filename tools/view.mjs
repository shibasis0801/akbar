// Local GPU benchmark and visual route. No production debug API is required.
import { serve } from './serve.mjs'
import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'
import { strict as assert } from 'node:assert'
await mkdir('work', { recursive: true })
const server = await serve()
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-gpu', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])],
})
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, acceptDownloads: true })
  const faults = []
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) console.log(m.type(), m.text().slice(0, 480))
  })
  page.on('pageerror', (e) => faults.push(e.message))
  await page.goto('http://127.0.0.1:' + server.address().port)
  await page.click('#begin')
  await page.waitForFunction(() => window.sikri?.world?.high && sikri.mode === 'playing', null, {
    timeout: 75000,
  })
  console.log(
    'Renderer',
    await page.evaluate(() => {
      const gl = sikri.engine.renderer.getContext(),
        ext = gl.getExtension('WEBGL_debug_renderer_info')
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
    }),
  )
  async function go({ i, hour = 0.25, yaw = 0, x, z, pitch = 0.085 }) {
    await page.evaluate(
      ({ i, x, z, hour, yaw, pitch }) => {
        const { world, travel } = sikri
        travel(i)
        world.hour = hour
        if (x != null) Object.assign(world.player, { x, z, yaw, pitch, y: 1.635 })
      },
      { i, hour, x, z, yaw, pitch },
    )
    await page.waitForTimeout(420)
  }
  const screen = async (name) =>
    page.screenshot({ path: 'work/' + name + '.jpg', type: 'jpeg', quality: 93 })
  async function bench(mode, i) {
    await page.evaluate((mode) => {
      sikri.options.quality = mode
      sikri.engine.size()
    }, mode)
    if (i < 0) await page.evaluate(() => sikri.act('sail'))
    else await go({ i })
    const sample = await page.evaluate(async (i) => {
      const { engine, world } = sikri,
        p = world.player
      const gl = engine.renderer.getContext(),
        r = engine.renderer.info.render
      const next = () => new Promise(requestAnimationFrame),
        yaw = p.yaw
      const values = []
      let t0 = await next(),
        prev = t0
      while (prev - t0 < 4750) {
        const now = await next(),
          s = (now - t0) / 1000
        if (s > 0.75) values.push(now - prev)
        p.yaw = yaw + 0.49 * Math.sin(s * 1.3)
        if (i === 0) p.z = 49 - s * 3.1
        prev = now
      }
      values.sort((x, y) => x - y)
      return {
        buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
        fps: +((values.length * 1000) / values.reduce((a, b) => a + b, 0)).toFixed(1),
        p95: +values[Math.floor(values.length * 0.95)].toFixed(1),
        triangles: r.triangles,
        calls: r.calls,
      }
    }, i)
    console.log(
      mode,
      i < 0 ? 'lake approach' : i === 4 ? 'panning pool' : 'market walk',
      JSON.stringify(sample),
    )
    if (mode === '7680' && i === 4) assert.deepEqual(sample.buffer, [7680, 4320])
  }
  await bench('7680', -1)
  await bench('7680', 4)
  await bench('7680', 0)
  await bench('3840', 4)
  await bench('3840', 0)
  await page.setViewportSize({ width: 1680, height: 709 })
  await bench('7680', 0)
  await screen('wide')
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.evaluate(() => {
    sikri.options.quality = '3840'
    sikri.engine.size()
  })
  for (let i = 0; i < 11; i++) {
    await go({ i, hour: 0.185 })
    console.log(i, await page.locator('#hint').textContent())
    await screen('stop-' + i)
  }
  await go({ i: 4, hour: 0.81, x: 0, z: 5.92, yaw: 0.12, pitch: 0.057 })
  await page.keyboard.press('h')
  await screen('lights')
  await go({ i: 4, hour: 0.807, x: 12.16, z: 14.88, yaw: 0.866, pitch: 0.078 })
  await page.evaluate(() => {
    sikri.act('camera')
    sikri.act('hide')
    Object.assign(sikri.world.player, { y: 3.86, pitch: 0.026 })
    sikri.world.zoom = 1.31
  })
  await screen('reflect')
  const [sunset] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('p')])
  await sunset.saveAs('work/Evening-8K.jpg')
  await page.waitForTimeout(2750)
  await go({ i: 4, hour: 0.131, x: 11.56, z: 14.7, yaw: 0.81, pitch: 0.075 })
  await screen('dawn')
  const [photo] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('p')])
  await photo.saveAs('work/Sikri-8K.jpg')
  await page.waitForTimeout(2750)
  await go({ i: 4, hour: 0.97, x: 0, z: 5.45, yaw: 0.125, pitch: 0.055 })
  await screen('night')
  assert.deepEqual(faults, [])
} finally {
  await browser.close()
  server.close()
}
