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
    ignoreEscape = 0
  const reset = () => {
    held.clear()
    world.focus = 1
    right = left = null
    a = b = 0
    knob.style.transform = ''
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
    if (actions[e.code]) api.act(actions[e.code])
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
    try {
      canvas.requestPointerLock?.()?.catch(() => {})
    } catch {}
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
    canvas.setPointerCapture(right)
    if (e.pointerType === 'mouse' && e.button === 0) lock()
  })
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== right || locked || !api.playing()) return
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
  function move(e) {
    const r = joy.getBoundingClientRect()
    const x = (e.clientX - r.x - r.width / 2) / (0.38 * r.width),
      y = (e.clientY - r.y - r.height / 2) / (0.38 * r.height)
    const mag = Math.max(1, Math.hypot(x, y))
    a = x / mag
    b = -y / mag
    knob.style.transform = 'translate(' + a * 78 + '%,' + -b * 78 + '%)'
  }
  joy.onpointerdown = (e) => {
    left = e.pointerId
    joy.setPointerCapture(left)
    move(e)
  }
  joy.onpointermove = (e) => {
    if (e.pointerId === left) move(e)
  }
  const lift = (e) => {
    if (e.button === 2 || !e.buttons) world.focus = 1
    if (e.pointerId === left) {
      left = null
      a = b = 0
      knob.style.transform = ''
    }
    if (e.pointerId === right) right = null
  }
  for (const type of ['pointerup', 'pointercancel']) document.addEventListener(type, lift)
  window.addEventListener('blur', () => {
    reset()
    if (api.playing()) api.act('pause')
  })
  function read(dt) {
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
      x: down('KeyD') - down('KeyA') + a + ax,
      z: down('KeyW') - down('KeyS') + b + ay,
      up:
        down('Space') -
        down('KeyC') +
        (pad && api.playing()
          ? Number(pad.buttons[7]?.pressed || 0) - Number(pad.buttons[6]?.pressed || 0)
          : 0),
      run: run || fast || down('ShiftLeft') || down('ShiftRight'),
    }
  }
  function axis(n) {
    return Math.abs(n) > 0.17 ? (n - Math.sign(n) * 0.17) / 0.83 : 0
  }
  return {
    read,
    reset,
    lock,
    toggleRun() {
      fast = !fast
      $('run').classList.toggle('selected', fast)
    },
  }
}
