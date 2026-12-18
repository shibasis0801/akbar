import stoneCode from './stone.wasm'
import { stoneCuts } from './stone.js'
import * as T from 'three'
import { courtZ, square } from './board.js'
import { jobs } from './commission.js'
import { presentation } from './presentation.js'
import { lens } from './camera.js'
import { buildCity } from './city.js'
import { heavens, air } from './light.js'
import { resources } from './materials.js'
import { company } from './people/company.js'
import { clamp } from './geometry.js'

export async function engine(canvas, world, options, report, first) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: false,
    antialias: false,
    powerPreference: 'high-performance',
  })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.toneMapping = T.ACESFilmicToneMapping
  const display = presentation(renderer)
  const gl = renderer.getContext()
  const limit = Math.min(
    gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
    renderer.capabilities.maxTextureSize,
    ...gl.getParameter(gl.MAX_VIEWPORT_DIMS),
  )
  const camera = new T.PerspectiveCamera(65, innerWidth / innerHeight, 0.056, 500)
  const scene = new T.Scene(),
    clock = { value: 0 }
  const native = renderer.extensions.has('WEBGL_multi_draw') ? stoneCuts(stoneCode) : null
  const mats = await resources(renderer, (n) => report(0.44 + n * 0.09), first)
  performance.mark('sikri-materials')
  world.maximum = options.quality === '7680'
  const sky = heavens(scene, mats.tex, renderer, clock, world)
  mats.partition = await native
  const layout = buildCity(scene, mats, world),
    dust = air(scene, clock, sky.night)
  if (mats.partition) performance.mark('sikri-stone-cuts')
  report(0.62)
  await new Promise((r) => setTimeout(r, 0))
  const animate = company(scene, mats, world, clock)
  performance.mark('sikri-city')
  let automatic = 1,
    fast = 3968,
    stable = 0
  function size(mode = options.quality, customWidth = 0, customHeight = 0) {
    world.maximum = mode === '7680'
    const aspect = customWidth ? customWidth / customHeight : Math.max(1, innerWidth) / Math.max(1, innerHeight)
    const long =
      mode === 'auto'
        ? Math.min(Math.max(innerWidth, innerHeight) * Math.min(devicePixelRatio, 2), 3840) * automatic
        : mode === 'speed'
          ? Math.min(
              fast,
              world.player.z > 27 && world.player.z < 51 && world.player.y < 5 ? 3840 : 4736,
            )
          : Number(mode)
    // Chrome also caps total drawing-buffer pixels. Fit the 8K pixel budget to tall windows.
    const edge = Math.min(
      limit,
      customWidth ? Math.max(customWidth, customHeight) : long,
      Math.sqrt(7680 * 4320 * Math.max(aspect, 1 / aspect)),
    )
    const w = Math.max(1, Math.floor(Math.min(1, aspect) * edge)),
      h = Math.max(1, Math.floor(Math.min(1, 1 / aspect) * edge))
    camera.aspect = aspect
    camera.fov = aspect < 1 ? 75 : 65
    camera.updateProjectionMatrix()
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false)
    if (gl.drawingBufferWidth !== w || gl.drawingBufferHeight !== h) {
      if (!customWidth && mode !== '1920') {
        const dimensions = size(mode === '7680' ? '3840' : '1920')
        // A buffer size limit does not require simpler meshes or shadows.
        world.maximum = mode === '7680'
        return dimensions
      }
      else throw new Error('This device could not allocate the requested resolution.')
    }
    display.resize(world.maximum && !customWidth, w, h)
    return [canvas.width, canvas.height]
  }
  function view() {
    const p = world.preview || world.player
    camera.position.set(p.x, p.y ?? 1.632, p.z)
    camera.rotation.set(p.pitch, p.yaw, p.roll || 0, 'YXZ')
    lens(camera, world, p)
    if (world.match) {
      // The full cross sits to the left of the move panel, including the
      // last square on the near arm. Leave enough room for the raised pieces.
      const span = (11 * square) / Math.min(0.84, 0.428 * camera.aspect)
      const height = span / (2 * Math.tan((camera.fov * Math.PI) / 360))
      camera.position.set(0.202 * span * camera.aspect, height + 0.04, courtZ)
      camera.rotation.set(-Math.PI / 2, 0, 0, 'YXZ')
    }
    if (world.job) {
      const j = jobs[world.job.id]
      camera.position.set(...j.eye)
      const look = new T.Vector3(...j.target)
      if (camera.aspect < 0.93)
        camera.position
          .sub(look)
          .multiplyScalar(Math.min(1.55, 0.9 / camera.aspect))
          .add(look)
      camera.lookAt(look)
    }
    if (world.weigh) {
      const distance = Math.max(1.18, 1.19 / camera.aspect)
      camera.position.set(-9.4, 1.85, 33.44 + distance)
      camera.lookAt(-9.4, 1.11, 33.44)
    }
    camera.updateMatrixWorld()
  }
  let currentTime = 0
  function draw(t, dt = 0, force = false) {
    currentTime = clock.value = t
    view()
    sky.light(world.hour, force)
    sky.cull(camera)
    mats.prepare(camera)
    for (const f of layout.clocks) f(t, dt, camera)
    animate(camera, t)
    dust(t, canvas.height)
    renderer.render(scene, camera)
    display.resolve()
  }
  function adjust(hz) {
    if (options.quality === 'speed') {
      // Leave headroom for crowds. Ignore isolated stalls and avoid hunting against vsync.
      const capped = [60, 75, 90, 100].some((rate) => Math.abs(hz - rate) < 1.7)
      const scale = capped
        ? 1
        : hz < 116
          ? clamp(Math.sqrt(hz / 134), 0.73, 0.94)
          : hz > 148
            ? 1.065
            : 1
      if (scale === 1) {
        stable = 0
        return
      }
      if (scale > 1 && ++stable < 2) return
      stable = 0
      const p = world.player
      const inMarket = p.z > 27 && p.z < 51 && Math.abs(p.x) < 20 && p.y < 5
      const target = clamp(Math.round((fast * scale) / 128) * 128, 1536, inMarket ? 3840 : 4736)
      if (fast !== target) {
        fast = target
        size()
      }
      return
    }
    if (options.quality !== 'auto') return
    const factor = hz < 47 ? 0.85 : hz > 58 ? 1.065 : 1
    let target = clamp(automatic * factor, 0.55, 1)
    if (Math.abs(target - automatic) > 0.03) {
      automatic = target
      size()
    }
  }
  async function capture(photo = false) {
    const canvasCopy = document.createElement('canvas')
    if (photo && limit < 7680) throw Error('8K unavailable')
    try {
      if (photo) size('7680', 7680, 4320)
      draw(currentTime, 0, true)
      canvasCopy.width = photo ? canvas.width : Math.min(1580, canvas.width)
      canvasCopy.height = photo
        ? canvas.height
        : Math.round((canvasCopy.width * canvas.height) / canvas.width)
      if (canvasCopy.height > 1820 && !photo) {
        canvasCopy.height = 1820
        canvasCopy.width = Math.round((1820 * canvas.width) / canvas.height)
      }
      canvasCopy.getContext('2d').drawImage(canvas, 0, 0, canvasCopy.width, canvasCopy.height)
    } finally {
      if (photo) {
        size()
        draw(currentTime, 0, true)
      }
    }
    return canvasCopy
  }
  report(0.78)
  view()
  sky.light(world.hour, true)
  animate(camera, 0)
  report(0.88)
  await Promise.all([renderer.compileAsync(scene, camera), display.warm()])
  performance.mark('sikri-shaders')
  report(0.98)
  // Do not hold the title or the boat for market props. The base pass is shared
  // with the title. Only entering play opts in to the much larger 8K stream.
  let base, background, props, full
  const refine = () => {
    if (!base) {
      props = mats.details(layout.items)
      base = mats.refine(true)
      background = base.then(() => mats.refine(false))
    }
    return base
  }
  const stream = () =>
    (full ??= refine().then(async () => {
      const [label] = await Promise.all([mats.high(options.compact), background])
      if (label) {
        world.textures = label
        world.high = true
      }
      await props
    }))
  return { draw, size, adjust, refine, stream, capture, camera, scene, max: limit, renderer }
}
