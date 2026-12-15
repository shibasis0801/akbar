// Uses the local game handles for positioning and waits. Play through the interactive controls.
import { serve } from './serve.mjs'
import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'
import { emptyBoard, moveCounter, playTurn, throwShells } from '../src/board.js'
import { dice } from '../src/math.js'
import { tasks } from '../src/commission.js'
import { places } from '../src/story.js'

const rnd = dice(771)
for (let j = 0; j < 350; j++) {
  const b = emptyBoard()
  while (!b.winner && b.turns < 300) {
    b.roll = throwShells(rnd)
    playTurn(b, b.steps[0] === 36 ? 1 : 0, rnd)
  }
  assert.ok(b.winner)
}
const sample = emptyBoard()
sample.steps[2] = 21
assert.equal(moveCounter(sample, 0, 3), 1)
sample.steps[2] = 22
assert.equal(moveCounter(sample, 0, 1), 0)
await mkdir('work', { recursive: true })
const server = await serve()
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-gpu', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])],
})
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
const errors = []
const shot = async (name) => {
  await page.waitForTimeout(250)
  await page.screenshot({ path: 'work/' + name + '.jpg', type: 'jpeg', quality: 95 })
}
const press = (key) => page.keyboard.press(key),
  click = (id) =>
    page
      .locator('[data-action="' + id + '"]:visible')
      .first()
      .click()
const until = (fn, arg) => page.waitForFunction(fn, arg, { timeout: 11000 })
const go = async (i, x, z, yaw) => {
  await page.evaluate(
    ({ i, x, z, yaw }) => {
      sikri.travel(i)
      if (x != null) Object.assign(sikri.world.player, { x, z, yaw, pitch: -0.12 })
    },
    { i, x, z, yaw },
  )
  await page.waitForTimeout(240)
  console.log('Location', i, await page.locator('#hint').textContent())
}
page.on('pageerror', (e) => {
  errors.push(e.message)
  console.log(e.stack)
})
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 300))
})
try {
  await page.goto('http://127.0.0.1:' + server.address().port)
  await page.waitForSelector('#title.live')
  const views = new Set()
  for (let i = 0; i < 5; i++) {
    views.add(await page.locator('#vPlace').innerText())
    await click('nextView')
  }
  assert.equal(views.size, 5)
  await page.evaluate(() => (sikri.options.quality = '1920'))
  await click('begin')
  await until(() => sikri.mode === 'playing')
  await page.keyboard.down('w')
  await page.keyboard.down('a')
  await press('r')
  await until(() => sikri.world.journey > 0.13 && sikri.world.drift < -0.69)
  await page.keyboard.up('w')
  await page.keyboard.up('a')
  assert.ok(await page.evaluate(() => sikri.world.journey > 0.1 && sikri.world.drift < -0.5))
  await shot('rowing')
  await press('e')
  await until(() => sikri.world.route)
  const routes = await page.evaluate(
    ({ places, tasks }) => {
      const w = sikri.world
      const targets = new Map(
        tasks
          .filter((t) => typeof t[2] === 'number' && t[0] !== 'land' && t[0] !== 'encore')
          .map((t) => [t.slice(2).join(','), t.slice(2)]),
      )
      targets.set('evening', [0, -1.22])
      targets.set('arcade', [-9.6, 37.43])
      targets.set('palace', [-58.36, 28])
      targets.set('holi', [-6.79, 21.98])
      const failed = []
      let count = 0
      for (const [id, [u, v]] of targets)
        for (let [name, x, z] of places) {
          if (name === 'Upper terrace') continue
          count++
          let i = 0
          for (; i < 2350 && Math.hypot(x - u, z - v) > 1.3; i++) {
            const [a, b] = w.route(x, z, u, v, i * 0.025)
            const dx = a - x,
              dz = b - z,
              s = 0.079 / Math.max(0.08, Math.hypot(dx, dz))
            if (w.can(x + dx * s, z)) x += dx * s
            if (w.can(x, z + dz * s)) z += dz * s
          }
          if (i === 2350) failed.push([id, name, x, z])
        }
      return { count, failed }
    },
    { places, tasks },
  )
  assert.deepEqual(routes.failed, [])
  console.log('Walkable routes checked', routes.count)
  await press('n')
  await until(() => !sikri.options.guide)
  await press('n')
  await go(0, -0.9, 44.6, 1.03)
  async function craft(id) {
    await press('e')
    await until((id) => sikri.world.job?.id === id, id)
    await shot(id)
    for (let j = 0; j < 9; j++) {
      await until(
        () =>
          sikri.world.job?.finished ||
          !sikri.world.job ||
          Math.abs(parseFloat(document.querySelector('#gauge i')?.style.left) - 50) < 10,
      )
      if (await page.evaluate(() => !sikri.world.job || sikri.world.job.finished)) break
      await press('e')
      await page.waitForTimeout(300)
    }
    await until((id) => sikri.world.visits.includes(id), id)
    console.log('Finished', id)
  }
  await craft('dye')
  await go(1)
  await press('e')
  await click('high')
  await go(1)
  await craft('printer')
  for (const [id, side] of [
    ['pearls', -1],
    ['saffron', 1],
  ]) {
    await go(1, side * 2.13, 32.41, (-side * Math.PI) / 2)
    await press('e')
    await until((id) => sikri.world.visits.includes(id), id)
    const speaker = await page.evaluate((key) => [sikri.world.speaking, sikri.world.people[key].x], id)
    assert.deepEqual(speaker, [side < 0 ? 'Pearl stringer' : 'Spice seller', side * 5.08])
    await shot(id)
  }
  await go(11)
  assert.match(await page.locator('#zone').textContent(), /Jodha Bai/)
  await go(11, -58.48, 28, Math.PI / 2)
  assert.equal(await page.locator('#dialog').isVisible(), false)
  await press('e')
  await until(() => sikri.world.visits.includes('flower'))
  await page.waitForTimeout(940)
  assert.equal(await page.locator('#dialog').isVisible(), false)
  await shot('blue-offering')
  await go(11, -6.79, 21.98, Math.PI / 2)
  assert.equal(await page.locator('#dialog').isVisible(), false)
  await press('e')
  await until(() => sikri.world.visits.includes('holi'))
  await page.waitForTimeout(1620)
  await shot('blue-tesu')
  await press('e')
  await until(() => sikri.world.speaking.includes('Hasan'))
  await press('e')
  await until(() => document.querySelector('#hint').textContent.includes('red cloth'))
  await press('e')
  await until(() => sikri.world.visits.includes('templeCloth'))
  await shot('blue-temple')
  assert.match(await page.locator('#dialog').innerText(), /Madan Mohan/)
  await press('e')
  await until(() => document.querySelector('#dialog').textContent.includes('Vrindavan'))
  await press('e')
  await until(() => document.querySelector('#dialog').textContent.includes('birds'))
  await go(3)
  await until(() => sikri.world.visits.includes('paint'))
  await go(3, 13.35, 24.33, Math.PI)
  await craft('grind')
  await go(9)
  await press('r')
  await until(() => sikri.world.visits.includes('pigeons'))
  await page.waitForTimeout(1260)
  await shot('flying')
  await go(10)
  await press('e')
  await until(() => sikri.menu === 'pachisi')
  await click('throw')
  await page.waitForTimeout(580)
  await shot('board')
  await click('piece-0')
  await page.waitForTimeout(1150)
  await page.setViewportSize({ width: 844, height: 390 })
  await press('e')
  await shot('board-mobile')
  await press('2')
  assert.equal(await page.evaluate(() => sikri.world.board.turns), 2)
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.evaluate(() => {
    for (let j = 0; j < 240 && !sikri.world.board.winner; j++) {
      sikri.act('throw')
      sikri.act(sikri.world.board.steps[0] === 36 ? 'piece-1' : 'piece-0')
    }
  })
  await shot('winner')
  await click('again')
  await press('e')
  await press('1')
  await click('back')
  await go(4)
  await press('f')
  await page.waitForSelector('#signature')
  await page.fill('#signature', 'Mira')
  assert.equal(await page.locator('[data-key=palette]').inputValue(), '4')
  assert.equal(await page.locator('[data-key=border]').inputValue(), '1')
  assert.equal(await page.locator('[data-key=pearls]').inputValue(), '1')
  await page.locator('[data-key=palette]').selectOption('5')
  await until(() => document.querySelector('[data-key=palette]').value === '5')
  assert.equal(await page.locator('[data-key=gild]').inputValue(), '1')
  await click('sign')
  await click('back')
  await go(3, 18.38, 25.49, Math.PI)
  await press('e')
  await until(() => sikri.world.exhibited)
  await shot('hung')
  await press('q')
  await click('sail')
  await until(() => sikri.world.player.z > 60)
  await press('e')
  await page.reload()
  await page.waitForSelector('#title.live')
  await page.evaluate(() => (sikri.options.quality = '1920'))
  await shot('replay-menu')
  await click('sail')
  await until(() => sikri.mode === 'playing')
  assert.ok(
    await page.evaluate(
      () =>
        sikri.world.player.z > 60 &&
        sikri.world.board.turns === 1 &&
        sikri.world.exhibited &&
        ['flower', 'holi', 'templeCloth'].every((id) => sikri.world.visits.includes(id)) &&
        sikri.art.name === 'Mira',
    ),
  )
  await press('e')
  await go(3, 18.38, 25.49, Math.PI)
  await shot('rehung')
  await press('b')
  await click('edit')
  assert.equal(await page.locator('[data-key=palette]').inputValue(), '5')
  assert.equal(await page.locator('[data-key=palette] option[value="6"]').textContent(), 'Tesu blossom')
  assert.equal(await page.locator('[data-key=pearls]').inputValue(), '1')
  await click('back')
  await until(() => !sikri.world.exhibited && !sikri.world.signed)
  await page.reload()
  await page.waitForSelector('#title.live')
  await page.evaluate(() => (sikri.options.quality = '1920'))
  await click('camera')
  await until(() => sikri.mode === 'playing' && sikri.world.photo)
  const y = await page.evaluate(() => sikri.world.player.y)
  await page.keyboard.down('Space')
  await page.waitForTimeout(600)
  await page.keyboard.up('Space')
  assert.ok((await page.evaluate(() => sikri.world.player.y)) > y + 0.35)
  await page.mouse.move(750, 500)
  await page.mouse.wheel(0, -60)
  await shot('lens')
  await press('l')
  await until(() => !sikri.world.photo)
  console.log(
    await page.evaluate(() => ({
      people: sikri.world.population,
      present: sikri.world.present,
      walkers: sikri.world.walkers,
    })),
  )
  assert.deepEqual(errors, [])
  console.log(
    'Crossing, crafts, pigeon flight, court game, workshop exhibition, save and photo flight checks passed.',
  )
} catch (error) {
  console.log(
    await page.evaluate(() => [
      sikri.menu,
      sikri.world.visits,
      document.querySelector('#hint').textContent,
      sikri.world.job,
    ]),
  )
  await shot('activity-failure')
  throw error
} finally {
  await browser.close()
  server.close()
}
