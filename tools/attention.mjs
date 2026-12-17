import assert from 'node:assert/strict'
import * as T from 'three'
import { slots, upload } from '../src/instances.js'
import { attend } from '../src/people/attention.js'
import { readFileSync } from 'node:fs'

const rig = JSON.parse(readFileSync('src/people/rig.json'))
assert.deepEqual(rig.bones.slice(3, 5), ['neck', 'head'])
assert.deepEqual(rig.joints[3], [0, 1.452, -0.002])
const attr = new T.InstancedBufferAttribute(new Int16Array(4 * 9), 4, true)
const p = { x: 0, y: 0, z: 0, scale: 1, seed: 1.9, loop: 'stand' }
function look(x, z, yaw = 0, y = 1.6) {
  attend(p, yaw, { x, y, z }, 2.4, true, attr, 2)
  return new T.Vector4().fromBufferAttribute(attr, 2).toArray()
}
const still = [0, 0, 0, 0]
const near = look(1, -1)
assert.ok(near[0] < -0.2)
assert.ok(Math.abs(near[0] + look(-1, -1)[0]) < 1e-5)
assert.ok(Math.abs(near[0] - look(-1, -1, Math.PI / 2)[0]) < 1e-5)
assert.ok(look(0, -1, 0, 2.1)[2] > 0)
for (const [x, z] of [
  [0, 1],
  [1, 0],
  [0, -6],
  [0, 0],
])
  assert.ok(look(x, z).every((n) => n === 0))
p.cargo = true
assert.deepEqual(look(1, -1), still)
p.cargo = false
for (let i = 0; i < 600; i++) {
  const angle = i * 0.03
  const [sy, cy, sx, cx] = look(Math.sin(angle), Math.cos(angle), angle * 0.48, Math.sin(i * 0.2) + 1.6)
  assert.ok(Math.abs(sy) <= 0.4 && Math.abs(sx) < 0.235)
  assert.ok(Math.abs(sy * sy + (cy + 1) ** 2 - 1) < 0.00006)
  assert.ok(Math.abs(sx * sx + (cx + 1) ** 2 - 1) < 0.00006)
}
upload(attr, 3)
assert.deepEqual(attr.updateRanges, [{ start: 0, count: 12 }])
const transforms = Array.from({ length: 9 }, (_, i) => new T.Matrix4().makeTranslation(i, 0, 0))
const mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 9)
transforms.forEach((m, i) => mesh.setMatrixAt(i, m))
const set = slots(mesh, transforms)
function frame(ids) {
  mesh.count = 0
  for (const i of ids) set.append(transforms[i])
  set.flush()
  assert.equal(mesh.visible, !!ids.length)
  ids.forEach((i, slot) => assert.equal(mesh.instanceMatrix.array[slot * 16 + 12], i))
}
frame([0, 1, 2, 3])
assert.equal(mesh.instanceMatrix.version, 0)
frame([0, 1, 4, 5])
assert.deepEqual(mesh.instanceMatrix.updateRanges, [{ start: 32, count: 32 }])
frame([])
frame([0, 1, 4, 5])
assert.equal(mesh.instanceMatrix.version, 1)
frame([1, 0, 4])
assert.deepEqual(mesh.instanceMatrix.updateRanges, [{ start: 0, count: 64 }])
mesh.instanceMatrix.clearUpdateRanges()
frame([1, 0, 3])
assert.deepEqual(mesh.instanceMatrix.updateRanges, [{ start: 32, count: 16 }])
console.log('Checked 600 sight lines, neck limits, occluded upload ranges and unchanged props.')

if (process.argv.includes('--scene')) {
  const { chromium } = await import('playwright-core')
  const { serve } = await import('./serve.mjs')
  const { mkdir } = await import('node:fs/promises')
  await mkdir('work', { recursive: true })
  const server = await serve()
  const args = ['--enable-gpu', '--mute-audio']
  if (process.platform === 'darwin') args.push('--use-angle=metal')
  let browser
  try {
    browser = await chromium.launch({ channel: 'chrome', headless: true, args })
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 480))
    })
    await page.goto('http://127.0.0.1:' + server.address().port)
    await page.click('#begin')
    await page.waitForFunction(() => window.sikri?.world.high && sikri.mode === 'playing', null, {
      timeout: 90000,
    })
    await page.evaluate(() => {
      sikri.options.quality = '1920'
      sikri.engine.size()
      sikri.travel(0)
    })
    for (const side of [-1, 1]) {
      const result = await page.evaluate(async (side) => {
        const { world, engine } = sikri
        const person = world.people.printer
        const dx = -Math.sin(person.a) * 1.35 + Math.cos(person.a) * 0.66 * side
        const dz = -Math.cos(person.a) * 1.35 - Math.sin(person.a) * 0.66 * side
        Object.assign(world.player, {
          x: person.x + dx,
          z: person.z + dz,
          yaw: Math.atan2(dx, dz),
          pitch: -0.09,
        })
        // Use a voiced line. The subtitle clock clears manually injected
        // speaker names on the very next update.
        sikri.act('high')
        for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame)
        let head,
          active = 0,
          capacity = 0
        engine.scene.traverse((o) => {
          const attr = o.geometry?.attributes
          if (!attr?.attention) return
          capacity += attr.track.count
          if (!o.visible) return
          active += o.count
          for (let i = 0; i < o.count; i++) {
            if (attr.track.getY(i) === Math.fround(person.seed) && attr.track.getW(i) > 0)
              head = attr.attention.getX(i)
          }
        })
        return { head, active, capacity, speaking: world.speaking }
      }, side)
      console.log('Market speaker', side, result)
      assert.equal(result.speaking, 'Karim · Printer')
      assert.ok(-result.head * side > 0.07)
      assert.ok(result.active > 0 && result.active < result.capacity)
      await page.screenshot({
        path: 'work/speaker-' + (side > 0 ? 'right' : 'left') + '.jpg',
        quality: 93,
      })
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser?.close()
    server.close()
  }
}
