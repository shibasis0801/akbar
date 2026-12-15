// Uncapped headless game-loop test. No display presentation rate is assumed.
import { serve } from './serve.mjs'
import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
const server = await serve()
const args = ['--enable-gpu', '--disable-frame-rate-limit', '--disable-gpu-vsync']
if (process.platform === 'darwin') args.push('--use-angle=metal')
const browser = await chromium.launch({ channel: 'chrome', headless: true, args })
try {
  const p = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.stack)
  })
  p.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) console.log(m.text().slice(0, 380))
  })
  await p.goto('http://127.0.0.1:' + server.address().port)
  await p.click('#begin')
  await p.waitForFunction(() => window.sikri?.world.high && sikri.mode === 'playing', null, {
    timeout: 95000,
  })
  console.log(
    'Ready',
    await p.evaluate(() => {
      const gl = sikri.engine.renderer.getContext(),
        ext = gl.getExtension('WEBGL_debug_renderer_info')
      return [
        ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
        sikri.engine.renderer.info.memory,
      ]
    }),
  )
  for (const mode of (process.env.MODES || '7680,3840,speed').split(',')) {
    for (const i of (process.env.STOPS || '4,0').split(',').map(Number)) {
      console.log(
        mode,
        i,
        await p.evaluate(
          async ({ mode, i }) => {
            const { engine: e, world: w, options: o, travel, act } = sikri
            if (i < 0) act('sail')
            else {
              travel(i)
              w.hour = 0.25
            }
            o.quality = mode
            e.size()
            const r = e.renderer,
              gl = r.getContext(),
              p = w.player,
              yaw = p.yaw
            const next = () => new Promise(requestAnimationFrame)
            const t0 = await next()
            let last = t0,
              tri = 0,
              count = 0,
              values = [],
              sizes = new Set()
            const warm = mode === 'speed' ? 6 : 1
            while (last - t0 < 1000 * (warm + 4)) {
              const t = await next(),
                phase = (t - t0) / 1000 - warm
              const a = Math.max(0, phase)
              if (i === 0) p.z = 47 - a * 3.1
              p.yaw = yaw + 0.49 * Math.sin((a + 0.75) * 1.3)
              if (phase > 0) {
                values.push(t - last)
                tri += r.info.render.triangles
                count += r.info.render.calls
                sizes.add(gl.drawingBufferWidth + 'x' + gl.drawingBufferHeight)
              }
              last = t
            }
            values.sort((a, b) => a - b)
            const frames = values.length
            return JSON.stringify({
              buffer: [...sizes],
              fps: +((1000 * frames) / values.reduce((a, b) => a + b, 0)).toFixed(1),
              median: values[frames >> 1].toFixed(2),
              p95: values[Math.floor(0.95 * frames)].toFixed(2),
              tri: Math.round(tri / frames),
              calls: Math.round(count / frames),
            })
          },
          { mode, i },
        ),
      )
    }
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  server.close()
}
