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
    if (m.type() === 'error' || /GL_INVALID|GL_OUT_OF_MEMORY|WebGL: too many errors/.test(m.text()))
      errors.push(m.text().slice(0, 380))
    if (['error', 'warning'].includes(m.type())) console.log(m.text().slice(0, 380))
  })
  if (process.env.NO_CUTS)
    await p.addInitScript(() => {
      Object.defineProperty(window, 'Worker', { value: undefined })
      Object.defineProperty(window, 'WebAssembly', { value: undefined })
    })
  await p.goto('http://127.0.0.1:' + server.address().port)
  await p.click('#begin')
  await p.waitForFunction(() => window.sikri?.world.high && sikri.mode === 'playing', null, {
    timeout: 95000,
  })
  const count = await p.evaluate(() => {
    let n = 0
    sikri.engine.scene.traverse((o) => {
      if (o.isBatchedMesh) n++
    })
    return n
  })
  if (process.env.NO_CUTS) assert.equal(count, 0)
  if (process.env.CUTS) assert.ok(count > 0)
  const offThread = await p.evaluate(() => performance.getEntriesByName('sikri-cast-worker').length > 0)
  if (process.env.NO_CUTS || process.env.CUTS) assert.equal(offThread, !!process.env.CUTS)
  console.log(
    'Stone batches',
    count,
    'Cast worker',
    offThread,
    'Refinements ready (ms)',
    await p.evaluate(() => Math.round(performance.now())),
  )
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
            // Reflector calls render() recursively. Reset once per game
            // frame to count the whole scene, including water and shadows.
            const autoReset = r.info.autoReset
            r.info.autoReset = false
            const t0 = await next()
            r.info.reset()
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
              r.info.reset()
              last = t
            }
            r.info.autoReset = autoReset
            if (gl.isContextLost()) throw new Error('Context lost during measurement')
            values.sort((a, b) => a - b)
            const frames = values.length
            return JSON.stringify({
              buffer: [...sizes],
              fps: +((1000 * frames) / values.reduce((a, b) => a + b, 0)).toFixed(1),
              median: values[frames >> 1].toFixed(2),
              p95: values[Math.floor(0.95 * frames)].toFixed(2),
              p99: values[Math.floor(0.99 * frames)].toFixed(2),
              over33ms: +((100 * values.filter((t) => t > 1000 / 30).length) / frames).toFixed(1),
              tri: Math.round(tri / frames),
              calls: Math.round(count / frames),
            })
          },
          { mode, i },
        ),
      )
    }
  }
  // Force the same turn even for a short benchmark with a single stop.
  // The broad lake can overlap both side planes when it is behind the eye.
  const passes = await p.evaluate(() => {
    const { engine: e, world: w, act } = sikri
    act('pause')
    e.size('1920')
    const shots = []
    const waters = e.scene.children.filter((o) => o.isReflector)
    const r = e.renderer,
      render = r.render
    r.render = function (scene, camera) {
      const water = waters.find((o) => o.camera === camera)
      if (water) shots.at(-1).push(water.position.z)
      return render.call(this, scene, camera)
    }
    try {
      for (const yaw of [-0.38, Math.PI, 0.38]) {
        w.preview = { x: 0, y: 1.65, z: 46, pitch: 0, yaw, fov: 63 }
        shots.push([])
        e.draw(5, 0, true)
      }
    } finally {
      w.preview = null
      r.render = render
    }
    return shots
  })
  assert.deepEqual(passes, [[0], [137], [0]], 'Only the visible water should render on a turn')
  if (process.env.PARITY) {
    assert.ok(count > 0)
    // Read back the same frozen shot with and without the range filter.
    // This deliberately runs after all timing, since readPixels stalls GL.
    const report = await p.evaluate(() => {
      const { engine: e, world: w } = sikri
      const gl = e.renderer.getContext(),
        batches = [],
        results = []
      e.scene.traverse((mesh) => {
        if (mesh.isBatchedMesh) batches.push([mesh, mesh.onBeforeRender])
      })
      function allFaces() {
        this._multiDrawStarts[0] = 0
        this._multiDrawCounts[0] = this.geometry.index.count
        this._multiDrawCount = 1
      }
      const pixels = () => {
        // Advance the simulation only once per camera. Even a zero-delta
        // game step can reposition people as they make room for each other.
        e.renderer.shadowMap.needsUpdate = true
        e.renderer.render(e.scene, e.camera)
        const { drawingBufferWidth: width, drawingBufferHeight: height } = gl
        const data = new Uint8Array(width * height * 4)
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, data)
        return data
      }
      try {
        w.hour = 0.25
        for (const [x, z, yaw] of [
          [-44.07, 29.25, 1.406],
          [6.65, 17.25, 0.66],
          [-0.7, 39.98, 0.47],
          [-1.14, -28.6, 0.31],
        ]) {
          w.preview = { x, y: 1.65, z, pitch: 0.06, yaw, fov: 63 }
          for (const [mesh] of batches) mesh.onBeforeRender = allFaces
          e.draw(12, 0, true)
          const full = pixels()
          const repeat = pixels()
          for (const [mesh, cut] of batches) mesh.onBeforeRender = cut
          const clipped = pixels()
          // A single comparison can miss an unstable derivative on the
          // embroidered coats. Both render paths must repeat exactly.
          const clippedAgain = pixels()
          let delta = 0,
            drift = 0,
            clippedDrift = 0,
            max = 0
          for (let i = 0; i < full.length; i++) {
            if (full[i] !== repeat[i]) drift++
            if (clipped[i] !== clippedAgain[i]) clippedDrift++
            if (full[i] !== clipped[i]) {
              delta++
              max = Math.max(max, Math.abs(full[i] - clipped[i]))
            }
          }
          results.push({ x, z, delta, drift, clippedDrift, max, bytes: full.length })
        }
      } finally {
        w.preview = null
        for (const [mesh, cut] of batches) mesh.onBeforeRender = cut
      }
      return results
    })
    console.log('Pixel check', report)
    assert.ok(
      report.every(({ delta, drift, clippedDrift }) => delta === 0 && drift === 0 && clippedDrift === 0),
      'Full or clipped architecture changed a frozen frame',
    )
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  server.close()
}
