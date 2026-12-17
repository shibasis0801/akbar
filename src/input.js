import { captureMouse } from './play-session.js'
import { motion } from './sensors.js'
const bound = (x, y) => Math.min(y, Math.max(x, -y))
export function controls(canvas, world, options, api) {
  const $ = (id) => document.getElementById(id),
    held = new Set(),
    joy = $('joystick'),
    knob = joy.firstElementChild
  const down = (k) => (held.has(k) ? 1 : 0)
  let left = null,
    right = null,
    a = 0,
    b = 0,
    dx = 0,
    dy = 0,
    keys = [],
    fast = false,
    locked = false,
    ignoreEscape = 0,
    focusFinger = null,
    origin = null,
    sprinting = false
  const sensors = motion({
    options,
    look: (dx, dy) => {
      if (api.playing()) look(dx, -dy, 1)
    },
  })
  let pinch = null,
    tap = null,
    previous = null
  const buzz = () => navigator.vibrate?.(8)
  function rest() {
    left = origin = null
    a = b = 0
    joy.style.left = joy.style.top = joy.style.bottom = knob.style.transform = ''
    joy.classList.remove('held', 'fast')
    sprinting = false
  }
  const reset = () => {
    held.clear()
    world.focus = 1
    pinch = tap = previous = null
    right = focusFinger = null
    rest()
    $('focus').classList.remove('selected')
  }
  const actions = {
    KeyL: 'camera',
    KeyN: 'guide',
    KeyE: 'act',
    KeyR: 'beat',
    KeyF: 'sketch',
    KeyB: 'book',
    KeyM: 'map',
    KeyT: 'wait',
    KeyP: 'photo',
    KeyH: 'hide',
    KeyC: 'crouch',
    Space: 'jump',
    KeyV: 'sound',
    KeyG: 'stats',
    KeyQ: 'pause',
    Escape: 'pause',
  }
  function key(e) {
    if (!api.playing()) {
      if (!e.repeat && $('match')) {
        if (e.code === 'KeyE' && $('match').querySelector('[data-action=throw]')) {
          api.act('throw')
          return
        }
        if (e.code === 'Digit1' || e.code === 'Digit2') {
          api.act(e.code === 'Digit1' ? 'piece-0' : 'piece-1')
          return
        }
      }
      if (!e.repeat && e.code === 'KeyE' && document.querySelector('[data-action=strike]')) {
        api.act('strike')
        return
      }
      if (e.code === 'Escape' && e.target?.tagName === 'SELECT') e.target.blur()
      if (!e.repeat && /^Digit[1-3]$/.test(e.code) && $('tilt'))
        api.act('weight-' + (Number(e.code[5]) - 1))
      else if (e.code === 'Escape' && !e.repeat && performance.now() > ignoreEscape) api.act('back')
      else if (['Enter', 'Space'].includes(e.code) && e.target.tagName === 'g') {
        e.preventDefault()
        api.act(e.target.dataset.action)
      } else if (e.code === 'Enter' && api.front() && e.target === document.body) api.act('begin')
      return
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return
    e.preventDefault()
    held.add(e.code)
    if (e.repeat) return
    if (world.photo && ['KeyC', 'Space'].includes(e.code)) return
    if (actions[e.code]) api.act(actions[e.code], e.timeStamp)
  }
  document.addEventListener('keydown', key)
  document.addEventListener('keyup', (e) => held.delete(e.code))
  function look(x, y, speed) {
    const p = world.player
    speed /= world.photo ? world.zoom : world.focus || 1
    p.yaw -= x * options.sensitivity * speed
    p.pitch = bound(p.pitch - y * options.sensitivity * speed, 1.46)
  }
  function lock() {
    if (!matchMedia('(pointer:fine)').matches || document.pointerLockElement || !api.playing()) return
    captureMouse(canvas, options.rawMouse, api.playing)
  }
  document.addEventListener('pointerlockchange', () => {
    const next = document.pointerLockElement === canvas
    if (!next && locked && api.playing()) {
      ignoreEscape = performance.now() + 240
      api.act('pause')
    }
    locked = next
    right = null
  })
  document.addEventListener('mousemove', (e) => {
    if (!locked || !api.playing()) return
    if (Math.abs(e.movementX) < 500 && Math.abs(e.movementY) < 500)
      look(e.movementX, e.movementY, 0.0021)
  })
  canvas.addEventListener('pointerdown', (e) => {
    if (!api.playing()) return
    if (e.pointerType === 'touch' && right !== null && !pinch && e.clientX >= innerWidth * 0.45) {
      canvas.setPointerCapture(e.pointerId)
      const x = e.clientX,
        y = e.clientY
      pinch = {
        id: e.pointerId,
        x,
        y,
        length: Math.max(12, Math.hypot(x - dx, y - dy)),
        zoom: world.photo ? world.zoom : world.focus || 1,
      }
      tap = previous = null
      return
    }
    if (e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.45) {
      startStick(e, true)
      return
    }
    if (right !== null) return
    if (e.button === 2) {
      world.focus = world.focusLevel || 2.1
      return
    }
    if (locked) {
      api.act('act')
      return
    }
    right = e.pointerId
    dx = e.clientX
    dy = e.clientY
    if (e.pointerType === 'touch') tap = { x: dx, y: dy, at: e.timeStamp }
    canvas.setPointerCapture(right)
    if (e.pointerType === 'mouse' && e.button === 0) lock()
  })
  canvas.addEventListener('pointermove', (e) => {
    if (locked || !api.playing()) return
    if (pinch && (e.pointerId === pinch.id || e.pointerId === right)) {
      if (e.pointerId === right) {
        dx = e.clientX
        dy = e.clientY
      } else {
        pinch.x = e.clientX
        pinch.y = e.clientY
      }
      const next = (pinch.zoom * Math.hypot(dx - pinch.x, dy - pinch.y)) / pinch.length
      if (world.photo) {
        world.zoom = Math.max(0.78, Math.min(5, next))
        api.photoUI()
      } else world.focus = Math.max(1, Math.min(5, next))
      return
    }
    if (e.pointerId !== right) return
    if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 9) tap = null
    look(e.clientX - dx, e.clientY - dy, e.pointerType === 'mouse' ? 0.0027 : 0.0047)
    dx = e.clientX
    dy = e.clientY
  })
  canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!api.playing() || !(world.photo || world.focus > 1)) return
      e.preventDefault()
      api.act(e.deltaY < 0 ? 'closer' : 'wider')
    },
    { passive: false },
  )
  // Like Konark, follow the left thumb beyond its reach, leaving the other free to look.
  function seat() {
    const half = joy.offsetWidth / 2
    joy.style.left = origin.x - half + 'px'
    joy.style.top = origin.y - half + 'px'
    joy.style.bottom = 'auto'
  }
  function move(e) {
    if (e.pointerId !== left) return
    const r = joy.offsetWidth * 0.3
    if (!r) return
    let x = e.clientX - origin.x,
      y = e.clientY - origin.y
    let d = Math.hypot(x, y)
    if (d > r * 1.9) {
      const k = 1 - (r * 1.9) / d
      origin.x += x * k
      origin.y += y * k
      x *= 1 - k
      y *= 1 - k
      d = r * 1.9
      seat()
    }
    a = d < r * 0.2 ? 0 : x / Math.max(d, r)
    b = d < r * 0.2 ? 0 : -y / Math.max(d, r)
    const running = d > r * 1.32 && (world.photo || world.player.z <= 51)
    if (running !== sprinting) {
      sprinting = running
      joy.classList.toggle('fast', running)
      if (running) buzz()
    }
    knob.style.transform = 'translate(' + a * r + 'px,' + -b * r + 'px)'
  }
  function startStick(e, floating) {
    if (left !== null || !api.playing() || !joy.offsetWidth) return
    e.currentTarget.setPointerCapture(e.pointerId)
    left = e.pointerId
    const box = joy.getBoundingClientRect()
    origin = floating
      ? { x: e.clientX, y: e.clientY }
      : { x: box.left + box.width / 2, y: box.top + box.height / 2 }
    if (floating) seat()
    joy.classList.add('held')
    move(e)
  }
  joy.onpointerdown = (e) => startStick(e, false)
  joy.onpointermove = move
  canvas.addEventListener('pointermove', move)
  $('focus').onpointerdown = (e) => {
    if (focusFinger !== null) return
    focusFinger = e.pointerId
    e.currentTarget.setPointerCapture(focusFinger)
    e.currentTarget.classList.add('selected')
    world.focus = world.focusLevel || 2.1
  }
  for (const action of ['jump', 'crouch']) {
    const control = $('mobile').querySelector('[data-action=' + action + ']')
    let lastTouch = -Infinity
    // Older WebKit versions synthesize a mouse click after a touch.
    control.onclick = (e) => {
      if (e.detail && performance.now() - lastTouch < 650) e.stopPropagation()
    }
    control.onpointerdown = (e) => {
      if (e.pointerType !== 'touch') return
      e.preventDefault()
      lastTouch = performance.now()
      buzz()
      api.act(action)
    }
  }
  $('mobile').oncontextmenu = (e) => e.preventDefault()
  const lift = (e) => {
    if (e.pointerId === focusFinger) {
      focusFinger = null
      $('focus').classList.remove('selected')
      world.focus = 1
    }
    if (e.pointerType === 'mouse' && (!e.buttons || e.button === 2)) world.focus = 1
    if (e.pointerId === left) rest()
    if (pinch && (e.pointerId === pinch.id || e.pointerId === right)) {
      if (e.pointerId === right) {
        right = pinch.id
        dx = pinch.x
        dy = pinch.y
      }
      pinch = null
      return
    }
    if (e.pointerId === right) {
      if (e.type === 'pointerup' && tap && e.timeStamp - tap.at < 260) {
        if (
          previous &&
          tap.at - previous.at < 345 &&
          Math.hypot(previous.x - tap.x, previous.y - tap.y) < 35
        ) {
          world.player.pitch = 0
          world.focus = 1
          if (world.photo) {
            world.zoom = 1
            api.photoUI()
          }
          previous = null
        } else previous = tap
      }
      tap = null
      right = null
    }
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    document.addEventListener(type, lift)
  window.addEventListener('resize', reset)
  document.documentElement.addEventListener('stagechange', reset)
  window.addEventListener('blur', () => {
    reset()
    if (api.playing()) api.act('pause')
  })
  function read(dt) {
    sensors.steering = api.playing() && world.player.z > 51 && !world.photo
    sensors.looking = api.playing() && !(sensors.steering && sensors.steer) && !pinch
    let pad
    try {
      pad = Array.from(navigator.getGamepads?.() || []).find((p) => p?.connected)
    } catch {}
    let ax = 0,
      ay = 0,
      run = false
    if (pad) {
      const press = pad.buttons.map((b) => b.pressed),
        hit = (i) => press[i] && !keys[i]
      if (api.playing()) {
        ax = axis(pad.axes[0])
        ay = -axis(pad.axes[1])
        run = press[7]
        look(axis(pad.axes[2]) * dt, axis(pad.axes[3]) * dt, 2.53)
        for (const [i, name] of [
          [0, 'act'],
          [1, 'jump'],
          [2, 'sketch'],
          [3, 'map'],
          [4, 'book'],
          [5, 'beat'],
          [9, 'pause'],
        ])
          if (hit(i)) api.act(name)
      } else {
        const buttons = Array.from(document.querySelectorAll('button,input,select,a')).filter(
          (b) => b.offsetWidth && !b.disabled,
        )
        if (hit(12) || hit(13)) {
          const index = buttons.indexOf(document.activeElement)
          buttons[(index + (hit(13) ? 1 : -1) + buttons.length) % buttons.length]?.focus()
        }
        if (hit(0))
          (buttons.includes(document.activeElement) ? document.activeElement : buttons[0])?.click()
        if (hit(1) || hit(9)) api.act('back')
        const el = document.activeElement
        if (hit(14) || hit(15)) {
          if (el.type === 'range') hit(14) ? el.stepDown() : el.stepUp()
          if (el.tagName === 'SELECT')
            el.selectedIndex = Math.min(
              el.options.length - 1,
              Math.max(0, el.selectedIndex + (hit(14) ? -1 : 1)),
            )
          el.dispatchEvent(new Event('input', { bubbles: true }))
        }
      }
      keys = press
    }
    if (api.playing())
      look(down('ArrowRight') - down('ArrowLeft'), down('ArrowDown') - down('ArrowUp'), 1.68 * dt)
    return {
      x: down('KeyD') - down('KeyA') + a + ax + (sensors.steering && left === null ? sensors.tilt : 0),
      z: down('KeyW') - down('KeyS') + b + ay,
      up:
        down('Space') -
        down('KeyC') +
        (pad && api.playing()
          ? Number(pad.buttons[7]?.pressed || 0) - Number(pad.buttons[6]?.pressed || 0)
          : 0),
      run: run || sprinting || fast || down('ShiftLeft') || down('ShiftRight'),
    }
  }
  function axis(n) {
    return Math.abs(n) > 0.17 ? (n - Math.sign(n) * 0.17) / 0.83 : 0
  }
  return {
    read,
    sensors,
    reset,
    lock,
    toggleRun() {
      fast = !fast
      $('run').classList.toggle('selected', fast)
    },
  }
}
