import * as T from 'three'
import { jobs } from './commission.js'
import { lens } from './camera.js'
import { buildCity } from './city.js'
import { heavens, air } from './light.js'
import { resources } from './materials.js'
import { company } from './people/company.js'
import { clamp } from './geometry.js'

export async function engine(canvas, world, options, report) {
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
  const gl = renderer.getContext()
  const limit = Math.min(
    gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
    renderer.capabilities.maxTextureSize,
  )
  const camera = new T.PerspectiveCamera(65, innerWidth / innerHeight, 0.056, 500)
  const scene = new T.Scene(),
    clock = { value: 0 }
  const mats = await resources(renderer, (n) => report(n * 0.53))
  const sky = heavens(scene, mats.tex, renderer, clock)
  const layout = buildCity(scene, mats, world),
    dust = air(scene, clock, sky.night)
  report(0.62)
  await new Promise((r) => setTimeout(r, 0))
  const animate = company(scene, mats, world, clock)
  const assets = mats.details(layout.items)
  let automatic = 1
  function size(mode = options.quality, customWidth = 0, customHeight = 0) {
    const aspect = customWidth ? customWidth / customHeight : innerWidth / innerHeight
    const long =
      mode === 'auto'
        ? Math.min(Math.max(innerWidth, innerHeight) * Math.min(devicePixelRatio, 2), 3840) * automatic
        : Number(mode)
    // Chrome also caps total drawing-buffer pixels. Fit the 8K pixel budget to tall windows.
    const edge = Math.min(
      limit,
      customWidth ? Math.max(customWidth, customHeight) : long,
      Math.sqrt(7680 * 4320 * Math.max(aspect, 1 / aspect)),
    )
    const w = Math.floor(Math.min(1, aspect) * edge),
      h = Math.floor(Math.min(1, 1 / aspect) * edge)
    camera.aspect = aspect
    camera.fov = aspect < 1 ? 75 : 65
    camera.updateProjectionMatrix()
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false)
    if (gl.drawingBufferWidth !== w || gl.drawingBufferHeight !== h) {
      if (!customWidth && mode !== '1920') return size(mode === '7680' ? '3840' : '1920')
      else throw new Error('This device could not allocate the requested resolution.')
    }
    return [canvas.width, canvas.height]
  }
  function view() {
    const p = world.preview || world.player
    camera.position.set(p.x, p.y ?? 1.632, p.z)
    camera.rotation.set(p.pitch, p.yaw, p.roll || 0, 'YXZ')
    lens(camera, world, p)
    if (world.match) {
      const height = Math.max(7.12, 5.05 / camera.aspect)
      camera.position.set(0.001, height, -19.9)
      camera.lookAt(0, 0.02, -20.28)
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
  }
  function adjust(hz) {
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
  size('1920')
  view()
  sky.light(world.hour, true)
  animate(camera, 0)
  await assets
  report(0.88)
  await renderer.compileAsync(scene, camera)
  draw(0, 0, true)
  report(0.98)
  const stream = () =>
    mats.high(() => {
      world.high = true
    })
  return { draw, size, adjust, stream, capture, camera, scene, max: limit, renderer }
}
