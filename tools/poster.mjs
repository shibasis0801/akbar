// Capture the opening camera directly from the game. Only the canvas is encoded.
import { serve } from './serve.mjs'
import { chromium } from 'playwright-core'
import { writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const server = await serve()
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-gpu', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])],
})
try {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 900 },
    reducedMotion: 'reduce',
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 450))
  })
  await page.goto('http://127.0.0.1:' + server.address().port)
  await page.waitForSelector('#title.live')
  await page.evaluate(() => sikri.engine.stream())
  const file = 'court',
    w = 3840,
    h = 2160
  const jpeg = await page.evaluate(
    ({ w, h }) => {
      sikri.engine.size('3840', w, h)
      sikri.engine.draw(0, 0, true)
      return document.getElementById('game').toDataURL('image/jpeg', 0.923).split(',')[1]
    },
    { w, h },
  )
  const bytes = Buffer.from(jpeg, 'base64')
  assert.deepEqual(errors, [])
  assert.ok(bytes.length > 75000)
  await writeFile('public/art/' + file + '.jpg', bytes)
  console.log('Captured', file, w, h, bytes.length)
} finally {
  await browser.close()
  server.close()
}
