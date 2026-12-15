// Navigation to input and a rendered HUD. The same clock includes the phone's
// outer page, rotated iframe and tap. Use a fresh browser context per game.
import { chromium } from 'playwright-core'
import { serve } from './serve.mjs'
import { mkdir, writeFile } from 'node:fs/promises'
import { strict as assert } from 'node:assert'

await mkdir('work', { recursive: true })
const routes = (process.env.ROUTES || 'local').split(',')
const mobile = !!process.env.PHONE
const speed = Number(process.env.MBPS)
const server = routes.includes('local') && (await serve())
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-gpu', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])],
})

async function measure(route) {
  const konark = route === 'konark'
  const base =
    route === 'local'
      ? 'http://127.0.0.1:' + server.address().port
      : 'https://' + route + '.shibasis.dev'
  const context = await browser.newContext({
    hasTouch: mobile,
    isMobile: mobile,
    viewport: mobile ? { width: 390, height: 844 } : { width: 1600, height: 900 },
  })
  const page = await context.newPage()
  if (speed) {
    const cd = await context.newCDPSession(page)
    await cd.send('Network.enable')
    await cd.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 60,
      downloadThroughput: speed * 125000,
      uploadThroughput: 625000,
    })
  }
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  if (process.env.FALLBACK && !konark) {
    // A truncated download must fall back to the original maps and plain archive.
    await page.route(/\/(opening|people)-[0-9a-f]+\.bin$/, (r) => r.fulfill({ body: 'truncated' }))
  }
  await page.addInitScript(() => {
    performance.setResourceTimingBufferSize(600)
    window.longTasks = []
    new PerformanceObserver((list) => {
      for (const x of list.getEntries())
        longTasks.push([Math.round(x.startTime), Math.round(x.duration)])
    }).observe({ type: 'longtask', buffered: true })
  })
  for (const visit of process.env.WARM ? ['cold', 'warm'] : ['cold']) {
    const file = 'work/' + (process.env.TAG || 'loading') + '-' + route + '-' + visit
    const snap = async (name) => page.screenshot({ path: file + '-' + name + '.jpg', quality: 94 })
    await page.goto(base, { waitUntil: 'commit', timeout: 90000 })
    const f = mobile
      ? await (await page.waitForSelector('iframe', { timeout: 30000 })).contentFrame()
      : page
    const begin = f.locator(konark ? 'body.ready #begin' : 'html:not(.booting) #begin')
    await begin.waitFor({ state: 'visible', timeout: 90000 })
    const stage = async (tag) => {
      const result = await f.evaluate((tag) => {
        const epoch = top.performance.timeOrigin
        const elapsed = performance.timeOrigin - epoch
        const timings = top === self ? [performance] : [top.performance, performance]
        const req = timings.flatMap((t) => {
          const shift = t.timeOrigin - epoch
          return t
            .getEntriesByType('resource')
            .filter((r) => /^https?:/.test(r.name) && r.initiatorType !== 'iframe')
            .map((r) => [
              r.name.split('/').pop(),
              Math.round(r.startTime + shift),
              Math.round(r.responseEnd + shift),
              r.transferSize,
              r.decodedBodySize,
              r.initiatorType,
            ])
        })
        const docs = timings.reduce(
          (sum, t) => sum + t.getEntriesByType('navigation')[0].transferSize,
          0,
        )
        const sum = req.reduce((a, b) => a + b[3], docs)
        return {
          tag,
          at: Math.round(performance.now() + elapsed),
          paint: performance
            .getEntriesByName('first-contentful-paint')
            .map((x) => Math.round(x.startTime + elapsed)),
          reqs: req.length,
          MB: +(sum / 1e6).toFixed(3),
          marks: performance
            .getEntriesByType('mark')
            .map((m) => [m.name, Math.round(m.startTime + elapsed)]),
          long: longTasks.map(([s, d]) => [Math.round(s + elapsed), d]),
          req,
        }
      }, tag)
      const { long, req, ...summary } = result
      console.log(route, visit, JSON.stringify(summary))
      return result
    }
    const first = await stage('controls')
    let title = null
    if (!process.env.IMMEDIATE || konark) {
      await f
        .locator(konark ? 'body.ready' : '#title.live')
        .waitFor({ state: 'attached', timeout: 115000 })
      title = await stage('live')
    }
    if (process.env.SHOTS) await snap('menu')
    if (mobile) await begin.tap()
    else await begin.click()
    if (process.env.SHOTS) {
      await page.waitForTimeout(500)
      await snap('load')
    }
    await f.locator(konark ? '#progressText' : '#hud').waitFor({ state: 'visible', timeout: 115000 })
    await f.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
    )
    const action = await stage('play')
    const buffer = await f.evaluate(() => {
      const canvas = document.querySelector('#game,#sea')
      const gl = canvas.getContext('webgl2')
      return [gl.drawingBufferWidth, gl.drawingBufferHeight]
    })
    if (process.env.SHOTS) await snap('arrival')
    console.log('buffer', buffer, errors)
    await writeFile(file + '.json', JSON.stringify({ first, title, action, buffer, errors }, null, 2))
    assert.deepEqual(errors, [])
    assert.ok(buffer[0] > buffer[1])
    if (!konark && !process.env.BASELINE) {
      const hasFallback = action.req.some(([name]) => name.startsWith('people-raw-'))
      assert.equal(hasFallback, !!process.env.FALLBACK)
      const boot = action.marks.find(([name]) => name === 'sikri-downloaded')[1]
      const early = action.req.filter(
        ([name, start]) => start < boot && /\.(mp3|gltf)$|^figures\.webp$/.test(name),
      )
      assert.deepEqual(early, [], 'Optional assets competed with the initial download')
    }
    if (visit === 'cold' && process.env.WARM) await page.goto('about:blank')
  }
  await context.close()
}
try {
  for (const route of routes) await measure(route)
} finally {
  await browser.close()
  if (server) server.close()
}
