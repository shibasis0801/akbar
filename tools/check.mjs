import { serve } from './serve.mjs'
import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'
import sharp from 'sharp'
await mkdir('work', { recursive: true })
const live = process.env.BASE,
  server = !live && (await serve())
const args = ['--enable-gpu']
if (process.platform === 'darwin') args.push('--use-angle=metal')
const browser = await chromium.launch({ channel: 'chrome', headless: true, args })
const url = live || 'http://127.0.0.1:' + server.address().port
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })
  const snap = async (tag) =>
    page.screenshot({ path: 'work/' + tag + '.jpg', type: 'jpeg', quality: 92 })
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.stack)
  })
  page.on('response', (r) => {
    if (r.status() >= 400) {
      errors.push('HTTP ' + r.status() + r.url())
      console.log(errors.at(-1))
    }
  })
  page.on('console', (m) => {
    if (m.type() === 'error' || /GL_INVALID|GL_OUT_OF_MEMORY|WebGL: too many errors/.test(m.text())) {
      errors.push(m.text().slice(0, 700))
      console.log(errors.at(-1))
    }
  })
  page.setDefaultTimeout(22000)
  const click = (name) =>
    page
      .locator('[data-action="' + name + '"]:visible')
      .first()
      .click()
  const press = (key) => page.keyboard.press(key)
  const wait = (ms) => page.waitForTimeout(ms)
  const show = async (name) => {
    await wait(380)
    await snap(name)
  }
  await page.goto(url, { waitUntil: 'load', timeout: 45000 })
  await page.evaluate(() => document.fonts.ready)
  await show('intro')
  if (!live) {
    await page.waitForFunction(() => window.sikri?.engine != null, null, { timeout: 60000 })
    const title = await page.evaluate(() => {
      const { engine, world } = sikri
      const gl = engine.renderer.getContext()
      const read = () => [gl.drawingBufferWidth, gl.drawingBufferHeight]
      const start = read()
      for (let i = 0; i < 16; ++i) engine.adjust(8)
      return [
        start,
        read(),
        world.maximum,
        world.maximum && engine.scene.children.find((o) => o.isDirectionalLight)?.shadow.map.width,
      ]
    })
    assert.deepEqual(title, [[7285, 4553], [7285, 4553], true, 6144])
  }
  await click('settings')
  await show('settings')
  assert.equal(await page.locator('[data-key=quality]').inputValue(), '7680')
  assert.equal(Number(await page.locator('[data-key=music]').inputValue()), 0.35)
  const raw = page.locator('[data-key=rawMouse]')
  assert.equal(await raw.isChecked(), true)
  await raw.uncheck()
  await page.locator('[data-key=stayAwake]').check()
  await click('back')
  await click('settings')
  assert.equal(await raw.isChecked(), false)
  assert.equal(await page.locator('[data-key=stayAwake]').isChecked(), true)
  await raw.check()
  await page.locator('[data-key=stayAwake]').uncheck()
  await page.selectOption('[data-key=quality]', '1920')
  await click('back')
  await click('credits')
  await show('credits')
  await click('back')
  await click('begin')
  await page.locator('#hud').waitFor({ state: 'visible', timeout: 50000 })
  if (process.env.CUTS) {
    const features = await page.evaluate(() =>
      ['sikri-stone-cuts', 'sikri-cast-worker'].map(
        (key) => performance.getEntriesByName(key).length > 0,
      ),
    )
    console.log('SIMD city and worker', features)
    assert.deepEqual(features, [true, true])
  }
  await wait(1600)
  await snap('arrival')
  await press('e')
  await page.mouse.click(721, 417)
  await page.waitForTimeout(150)
  if (await page.evaluate(() => !!document.pointerLockElement)) {
    await page.mouse.move(732, 421)
    await page.mouse.move(719, 418)
    console.log('Mouse captured')
  }
  await page.keyboard.down('w')
  await wait(2340)
  await page.keyboard.up('w')
  await snap('lane')
  if (!live) assert.ok(await page.evaluate(() => sikri.world.player.z < 46))
  await press('m')
  await show('map')
  await click('travel-1')
  await wait(360)
  console.log('market', await page.locator('#hint').innerText())
  await press('e')
  await wait(390)
  if (await page.locator('[data-action=high]').count()) {
    await snap('decision')
    await click(process.env.LOW ? 'low' : 'high')
  } else throw Error('market not interactive')
  await wait(360)
  const visit = async (i) => {
    await press('m')
    await page.locator('button[data-action="travel-' + i + '"]').click()
    await wait(425)
  }
  await visit(2)
  await press('e')
  await page.waitForSelector('#tilt')
  await show('rupee')
  await click('weight-0')
  await click('weight-1')
  if (!(await page.locator('#tilt').textContent()).includes('level')) {
    await click('weight-1')
    await click('weight-2')
    if (!(await page.locator('#tilt').textContent()).includes('level')) {
      await click('weight-0')
      await click('weight-1')
    }
  }
  await page.locator('#hud').waitFor({ state: 'visible' })
  await wait(220)
  assert.match(await page.locator('#dialog').innerText(), /rupee/)
  await visit(6)
  await press('e')
  await wait(110)
  assert.match(await page.locator('#dialog').innerText(), /my mother/)
  for (let i = 0; i < 5; i++) {
    await press('e')
    await wait(130)
  }
  assert.match(await page.locator('#dialog').innerText(), /Akbar/)
  await snap('court')
  await visit(5)
  await press('e')
  await wait(250)
  assert.match(await page.locator('#dialog').innerText(), /Come in/)
  await visit(9)
  await show('terrace')
  assert.match(await page.locator('#zone').innerText(), /Upper terrace/)
  await press('e')
  await wait(260)
  assert.match(await page.locator('#zone').innerText(), /Panch Mahal/)
  await visit(4)
  await wait(140)
  await snap('pool2')
  await press('f')
  await wait(650)
  await page.waitForFunction(() => document.querySelector('#folio')?.height === 1680)
  await show('book')
  assert.equal(await page.locator('[data-key=silver]').inputValue(), '1')
  await page.selectOption('[data-key=subject]', '1')
  await page.selectOption('[data-key=layout]', '1')
  await page.fill('#signature', 'Tara')
  await click('sign')
  await wait(600)
  await snap('signed')
  const [download] = await Promise.all([page.waitForEvent('download'), click('saveArt')])
  console.log('download', download.suggestedFilename())
  await download.saveAs('work/miniature.png')
  const data = await sharp(await download.path()).metadata()
  assert.equal(data.width, 1320)
  assert.equal(data.height, 1680)
  await click('back')
  await wait(360)
  await press('t')
  await show('time')
  await click('hour-3')
  await wait(1700)
  await snap('evening')
  for (let i = 0; i < 4; i++) {
    await press('r')
    await wait(435)
  }
  assert.match(await page.locator('#dialog').innerText(), /hear it turn/)
  await wait(4100)
  await snap('candles')
  await press('q')
  await show('pause')
  await click('settings')
  await page.locator('[data-key=stats]').check()
  if (!process.env.QUICK) {
    for (let mode of ['1920', '3840', '7680', 'speed', 'auto']) {
      await page.selectOption('[data-key=quality]', mode)
      await click('back')
      await click('resume')
      await wait(3250)
      console.log(mode, await page.locator('#stats').innerText())
      if (!live) {
        assert.equal(await page.evaluate(() => sikri.world.maximum), mode === '7680')
        if (mode === '7680') assert.match(await page.locator('#stats').innerText(), /7285 × 4553/)
      }
      await press('q')
      await click('settings')
    }
  }
  await page.selectOption('[data-key=quality]', '1920')
  await click('back')
  if (!process.env.QUICK) {
    const [photo] = await Promise.all([
      page.waitForEvent('download', { timeout: 40000 }),
      click('photo'),
    ])
    const { width, height } = await sharp(await photo.path()).metadata()
    console.log('photo', width, height)
    assert.equal(width, 7680)
    assert.equal(height, 4320)
  }
  await click('resume')
  if (!live)
    console.log(
      await page.evaluate(() => [
        sikri.world.tie,
        sikri.world.visits,
        sikri.art.name,
        sikri.world.player,
      ]),
    )
  await wait(500)
  await page.reload()
  await page.waitForSelector('#begin')
  assert.equal(await page.innerText('#begin'), 'Continue')
  await click('begin')
  await page.locator('#hud').waitFor({ state: 'visible', timeout: 50000 })
  await press('b')
  await wait(600)
  assert.equal(await page.locator('h2').innerText(), 'Your first credit')
  await page.close()
  const device = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 1,
  })
  device.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.stack)
  })
  await device.goto(url)
  const phone = await (await device.waitForSelector('#stage')).contentFrame()
  await phone.waitForFunction(() => innerWidth > innerHeight)
  await phone.waitForTimeout(450)
  const phoneShot = async (tag) => device.screenshot({ path: 'work/' + tag + '.jpg', quality: 87 })
  await phoneShot('phone')
  await phone.locator('[data-action=settings]').tap()
  assert.equal(await phone.locator('[data-key=quality]').inputValue(), '7680')
  if (process.env.LIGHT) {
    for (let i = 0; i < 4; i++) await phone.locator('.stepOption').first().tap()
    assert.equal(await phone.locator('[data-key=quality]').inputValue(), 'auto')
  }
  if (process.env.COMPACT) await phone.locator('[data-key=compact]').check()
  await phone.locator('[data-action=back]').tap()
  await phone.locator('#begin').tap()
  await phone.locator('#hud').waitFor({ state: 'visible', timeout: 50000 })
  await phone.waitForTimeout(600)
  await phoneShot('phoneGame')
  const buffer = await phone.evaluate(() => {
    const gl = document.querySelector('#game').getContext('webgl2')
    return [gl.drawingBufferWidth, gl.drawingBufferHeight]
  })
  console.log('phone drawing buffer', buffer)
  if (!process.env.LIGHT) assert.deepEqual(buffer, [7680, 3548])
  await phone.locator('#hud [data-action=map]').tap()
  await phone.waitForTimeout(500)
  await phoneShot('phoneMap')
  await phone.locator('button[data-action=travel-4]').tap()
  await phone.waitForTimeout(550)
  await phoneShot('phonePool')
  if (process.env.COMPACT) {
    const stream = await phone.evaluate(() =>
      performance.getEntriesByType('resource').map((r) => r.name),
    )
    assert.ok(stream.every((path) => !path.includes('/media/blocks/')))
    assert.ok(stream.some((path) => path.endsWith('/media/muslin-lite.webp')))
    console.log('Compact stream selected')
  }
  await phone.locator('#mobile [data-action=sketch]').tap()
  await phone.waitForFunction(() => document.querySelector('#folio')?.height === 1680)
  await phone.waitForTimeout(390)
  await phoneShot('phoneBook')
  await phone.locator('[data-action=sign]').tap()
  await phone.waitForSelector('[data-action=saveArt]')
  await device.close()
  assert.deepEqual(errors, [])
  console.log('Playthrough and touch checks passed')
} finally {
  await browser.close()
  if (server) server.close()
}
