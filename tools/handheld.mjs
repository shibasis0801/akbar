import { serve } from './serve.mjs'
import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
const server = await serve()
const args = ['--enable-gpu']
if (process.platform === 'darwin') args.push('--use-angle=metal')
const browser = await chromium.launch({ channel: 'chrome', headless: true, args })
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 1,
  })
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.stack)
  })
  p.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) console.log(m.text().slice(0, 380))
  })
  p.setDefaultTimeout(10000)
  const cd = await p.context().newCDPSession(p)
  await p.addInitScript(() => {
    // Simulate a browser without the optional orientation lock and fullscreen APIs.
    Object.defineProperty(Element.prototype, 'requestFullscreen', { value: undefined })
    if (typeof DeviceOrientationEvent !== 'undefined')
      Object.defineProperty(DeviceOrientationEvent, 'requestPermission', {
        value: async () => 'granted',
      })
    localStorage.setItem(
      'sikri.settings',
      JSON.stringify({ quality: '1920', motionLook: true, tiltSteer: true, music: 0.82 }),
    )
    window.starts = []
    window.mixLevels = []
    const set = AudioParam.prototype.setTargetAtTime
    AudioParam.prototype.setTargetAtTime = function (target, at, ramp) {
      if (ramp === 0.32 || ramp === 0.09 || ramp === 0.086) window.mixLevels.push([target, ramp])
      return set.call(this, target, at, ramp)
    }
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) window.starts.push([args[0], this.buffer.duration, this.loopEnd])
      return start.apply(this, args)
    }
  })
  await p.goto('http://127.0.0.1:' + server.address().port)
  const frame = await (await p.waitForSelector('#stage')).contentFrame()
  const tap = (action) =>
    frame
      .locator('[data-action="' + action + '"]:visible')
      .first()
      .tap()
  const shot = async (name) => {
    await p.waitForTimeout(440)
    await p.screenshot({ path: 'work/hand-' + name + '.jpg', quality: 90 })
  }
  await frame.waitForFunction(() => !!window.sikri)
  assert.equal(await p.evaluate(() => sikriShell.angle()), 90)
  await shot('upright')
  await tap('flip')
  assert.equal(await p.evaluate(() => sikriShell.angle()), 270)
  await tap('flip')
  await p.setViewportSize({ width: 568, height: 320 })
  await frame.waitForFunction(() => innerWidth === 568)
  await shot('tiny')
  await tap('begin')
  await frame.locator('#hud').waitFor({ state: 'visible', timeout: 45000 })
  await p.setViewportSize({ width: 390, height: 844 })
  await frame.waitForFunction(() => innerWidth === 844)
  await shot('upright-game')
  assert.equal(await frame.evaluate(() => sikri.options.music), 0.35)
  const gains = await frame.evaluate(() => window.mixLevels)
  assert.ok(gains.some(([target, ramp]) => ramp === 0.32 && Math.abs(target - 0.2625) < 0.0001))
  assert.ok(gains.some(([target, ramp]) => ramp === 0.086 && Math.abs(target - 0.78 * 0.67) < 0.0001))
  const rotate = async (width, height) => {
    await p.setViewportSize({ width, height })
    await frame.waitForFunction(
      ([w, h]) =>
        innerWidth === Math.max(w, h) &&
        innerHeight === Math.min(w, h) &&
        !!parent.sikriShell.angle() === h > w,
      [width, height],
    )
    assert.ok(
      await frame.evaluate(
        () =>
          innerWidth > innerHeight &&
          document.querySelector('#game').width > document.querySelector('#game').height,
      ),
    )
    console.log(
      'stage',
      await frame.evaluate(() => [innerWidth, innerHeight, parent.sikriShell.angle(), sikri.mode]),
    )
  }
  await rotate(844, 390)
  await shot('boat')
  await tap('map')
  await shot('map')
  await tap('travel-4')
  await p.waitForTimeout(670)
  await shot('pool')
  const player = () => frame.evaluate(() => ({ ...sikri.world.player }))
  const start = await player()
  const touch = (type, coords) =>
    cd.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: coords.map(([x, y], id) => ({ x, y, id })),
    })
  await touch('touchStart', [
    [220, 260],
    [605, 210],
  ])
  await touch('touchMove', [
    [221, 193],
    [525, 210],
  ])
  await p.waitForTimeout(440)
  assert.ok(await frame.locator('#joystick').evaluate((x) => x.classList.contains('fast')))
  await shot('move')
  const end = await player()
  console.log('movement', start, end)
  assert.ok(Math.abs(end.yaw - start.yaw) > 0.12)
  assert.ok(Math.hypot(end.x - start.x, end.z - start.z) > 0.4)
  await touch('touchEnd', [])
  await touch('touchStart', [
    [455, 163],
    [583, 165],
  ])
  await touch('touchMove', [
    [415, 163],
    [644, 165],
  ])
  await frame.waitForFunction(() => sikri.world.focus > 1.42)
  await touch('touchEnd', [])
  await p.touchscreen.tap(545, 182)
  await p.touchscreen.tap(545, 182)
  assert.equal(await frame.evaluate(() => sikri.world.focus), 1)
  const motion = await frame.evaluate(async () => {
    if (typeof DeviceOrientationEvent === 'undefined') return 'unavailable'
    const send = (alpha) =>
      dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha, beta: 20, gamma: 0 }))
    const yaw = sikri.world.player.yaw
    send(20)
    await new Promise((r) => setTimeout(r, 17))
    send(23)
    return Math.abs(sikri.world.player.yaw - yaw)
  })
  console.log('Motion yaw', motion)
  assert.ok(motion === 'unavailable' || motion > 0.02)
  await p.waitForTimeout(120)
  await rotate(667, 375)
  await shot('small')
  await tap('crouch')
  await frame.waitForSelector('[data-action=crouch][aria-pressed=true]')
  await tap('crouch')
  await tap('jump')
  await tap('pause')
  await shot('pause')
  await tap('settings')
  await shot('settings')
  await frame.locator('.stepOption').first().tap()
  assert.equal(await frame.evaluate(() => sikri.options.quality), 'auto')
  await rotate(375, 667)
  await tap('back')
  await tap('resume')
  await frame.waitForFunction(() => !document.querySelector('#hud').hidden)
  assert.equal(await frame.evaluate(() => document.getElementById('joystick').className), '')
  await tap('map')
  await tap('travel-1')
  await tap('act')
  await shot('trader-turned')
  await rotate(667, 375)
  await shot('trader')
  await tap('high')
  await shot('dialog')
  await tap('map')
  await tap('travel-11')
  await frame.waitForFunction(() => document.querySelector('#zone').textContent.includes('Jodha Bai'))
  await shot('palace')
  await frame.evaluate(() =>
    Object.assign(sikri.world.player, {
      x: -58.48,
      z: 28,
      yaw: Math.PI / 2,
      pitch: -0.12,
    }),
  )
  await frame.waitForFunction(() => document.querySelector('#hint').textContent.includes('flower'))
  await tap('act')
  await frame.waitForFunction(() => sikri.world.visits.includes('flower'))
  await frame.evaluate(() =>
    Object.assign(sikri.world.player, {
      x: -6.79,
      z: 21.98,
      yaw: Math.PI / 2,
      pitch: -0.12,
    }),
  )
  await frame.waitForFunction(() => document.querySelector('#hint').textContent.includes('Holi'))
  await tap('act')
  await frame.waitForFunction(() => sikri.world.visits.includes('holi'))
  await shot('holi')
  assert.ok(
    await frame.evaluate(
      () => document.querySelector('#dialog').getBoundingClientRect().bottom < innerHeight * 0.36,
    ),
  )
  await tap('map')
  await tap('travel-10')
  await tap('act')
  await tap('throw')
  await shot('board')
  const rightEdge = await frame.evaluate(() => {
    const a = sikri.engine.camera
    const p = a.position.clone().set(3.135, 0.03, -18.175).project(a)
    const panel = document.querySelector('#match').parentElement.getBoundingClientRect()
    return [p.y, ((p.x + 1) * innerWidth) / 2, panel.x, panel.bottom, innerHeight]
  })
  assert.ok(rightEdge[0] > -1 && rightEdge[1] < rightEdge[2] && rightEdge[3] <= rightEdge[4])
  await tap('piece-0')
  await frame.waitForFunction(() => sikri.world.board.turns === 1)
  const audio = await frame.evaluate(() => window.starts)
  console.log('starts', audio)
  const score = audio.filter(([, length]) => length > 107)
  assert.equal(score.length, 3)
  assert.equal(new Set(score.map(([t]) => t)).size, 1)
  assert.ok(
    score.every(([, duration, loop]) => Math.abs(loop - 108) < 0.03 && Math.abs(duration - 108) < 0.1),
  )
  assert.deepEqual(errors, [])
  console.log('Touch and landscape passed')
} finally {
  await browser.close()
  server.close()
}
