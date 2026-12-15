import { clamp, sin, cos, mix } from './math.js'
import { emptyBoard, throwShells, playTurn } from './board.js'
import { commission, lead, jobs, pulse, perform } from './commission.js'
import { cross } from './rowing.js'
import { views, shot, fly } from './camera.js'
import { controls } from './input.js'
import { motionDefault } from './sensors.js'
import { score, defaultMusic } from './sound.js'
import { places, times, area, encounter, hourName, readings } from './story.js'
import { compose, study, saveImage } from './folio.js'
import { opening, models } from './opening.js'
import {
  mapPage,
  primary,
  settings,
  credits,
  button,
  select,
  slider,
  edge,
  icon,
  back,
  heading,
} from './pages.js'
const $ = (id) => document.getElementById(id),
  canvas = $('game')
let stage
try {
  stage = parent.sikriShell
} catch {}
const touch =
  !!stage ||
  matchMedia('(pointer:coarse)').matches ||
  (navigator.maxTouchPoints > 0 && innerWidth < 1024)
if (touch) {
  for (const kind of ['gesturestart', 'gesturechange', 'contextmenu'])
    document.addEventListener(
      kind,
      (e) => {
        if (e.target.closest?.('#game,#hud')) e.preventDefault()
      },
      { passive: false },
    )
  document.addEventListener(
    'touchstart',
    (e) => {
      if (e.cancelable && e.target.closest?.('#game,#joystick')) e.preventDefault()
    },
    { capture: true, passive: false },
  )
}
const load = (key, defaultValue) => {
  try {
    return JSON.parse(localStorage.getItem('sikri.' + key)) ?? defaultValue
  } catch {
    return defaultValue
  }
}
const store = (key, x) => {
  try {
    localStorage.setItem('sikri.' + key, JSON.stringify(x))
    return true
  } catch {
    return false
  }
}
const saved = load('journey', null)
const options = {
  quality: navigator.connection?.saveData ? 'auto' : '7680',
  compact: false,
  sensitivity: 1,
  volume: 0.78,
  music: defaultMusic,
  mute: false,
  captions: true,
  guide: true,
  motion: true,
  motionLook: motionDefault,
  tiltSteer: motionDefault,
  stats: false,
  ...load('settings', {}),
}
// The old default falls between the slider's 5% stops. Keep all manual choices.
if (options.music === 0.82) options.music = defaultMusic
const player = { x: -0.118, z: 72.96, y: 1.62, yaw: 0, pitch: 0.014 }
const world = {
  terrace: false,
  hour: 0.024,
  tie: 0,
  people: null,
  player,
  print: false,
  visits: [],
  speaking: '',
  journey: 0,
  haul: 0,
}
let viewpoint = 0,
  movieTime = 0,
  lastView = -1,
  restore = null
const glide = !matchMedia('(prefers-reduced-motion: reduce)').matches
function titleView(change = 0) {
  viewpoint = (viewpoint + views.length + change) % views.length
  const view = views[viewpoint]
  $('vPlace').textContent = places[view.i][0]
  $('vTime').textContent = view.time
  $('dots').innerHTML = views
    .map((_, i) => '<i class="' + (i === viewpoint ? 'on' : '') + '"></i>')
    .join('')
  movieTime = 0
  shot(world, viewpoint)
  if (game) game.draw(movieTime, 0, true)
}
const audio = score(world, options)
let game,
  engineTask,
  started = false,
  mode = 'title',
  menu = '',
  from = '',
  art = load('folio', null),
  redraw,
  showUI = true
let targetHour = null,
  now = 0,
  walk = 0,
  vx = 0,
  vz = 0,
  altitude = 0,
  vy = 0,
  low = false,
  currentZone = '',
  lastZone = 0,
  lines = [],
  speechEnd = 0,
  voice = '',
  cooldown = -25,
  tipUntil = 0,
  notifyTO,
  frameTimer = 0,
  saveAt = 0,
  actionHint = '',
  actionKey = '',
  fps = 0,
  avg = 0,
  frames = [],
  lastPerf = 0
titleView()
const overlay = $('overlay'),
  title = $('title'),
  hud = $('hud'),
  progress = $('progress'),
  dialog = $('dialog')
const playing = () => mode === 'playing'
const controller = controls(canvas, world, options, {
  act,
  photoUI,
  playing,
  front: () => !menu && mode === 'title',
})
for (const node of document.querySelectorAll('[data-icon]')) node.innerHTML = icon(node.dataset.icon)
function soundIcon() {
  const b = document.querySelector('[data-action="sound"]')
  b.innerHTML = icon(options.mute ? 'muted' : 'sound')
  b.setAttribute('aria-label', options.mute ? 'Turn on sound' : 'Mute sound')
}
soundIcon()
if (saved) {
  $('begin').querySelector('span').textContent = 'Continue'
  $('replay').hidden = false
}
function toast(text, duration = 2600) {
  $('notification').textContent = text
  $('notification').classList.add('on')
  clearTimeout(notifyTO)
  notifyTO = setTimeout(() => $('notification').classList.remove('on'), duration)
}
function persist() {
  if (!started || player.z > 51 || world.photo) return
  store('journey', {
    terrace: world.terrace,
    x: player.x,
    z: player.z,
    yaw: player.yaw,
    pitch: player.pitch,
    h: world.hour,
    tie: world.tie,
    print: world.print,
    visits: world.visits,
    exhibited: world.exhibited,
    board: world.board,
    haul: world.haul,
  })
}
function rememberArt() {
  world.signed = !!art?.signed
  if (!store('folio', art)) toast('Storage is full. Download the page to keep it.')
}
function beginEngine() {
  if (engineTask) return engineTask
  let last = -1
  function report(n) {
    const percentage = Math.round(n * 100)
    if (percentage <= last) return
    last = percentage
    progress.querySelector('.track div').style.width = percentage + '%'
    $('loadlabel').textContent =
      n < 0.55 ? 'Mixing the pigments' : n < 0.85 ? 'Opening the city gates' : 'First light on the lake'
    progress.querySelector('small').textContent = percentage + '%'
  }
  report(0.02)
  let textures = 0,
    characters = 0
  const update = () => report(0.02 + textures * 0.14 + characters * 0.26)
  const pack = opening((n) => {
    textures = n
    update()
  })
  const cast = models((n) => {
    characters = n
    update()
  })
  engineTask = Promise.all([import('./engine.js'), pack, cast]).then(async ([{ engine }, first]) => {
    performance.mark('sikri-downloaded')
    report(0.44)
    const instance = await engine(canvas, world, options, report, first)
    if (mode === 'title') {
      game = instance
      game.size(options.quality === '7680' ? '3840' : options.quality)
      game.draw(movieTime, 0, true)
      title.classList.add('live')
      performance.mark('sikri-title')
      requestAnimationFrame(() => instance.refine())
    }
    return instance
  })
  engineTask.catch(() => {})
  return engineTask
}
function close() {
  overlay.hidden = $('shade').hidden = true
  overlay.innerHTML = ''
  overlay.className = ''
  menu = ''
  from = ''
}
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  if (!started) return
  persist()
  controller.reset()
  document.exitPointerLock?.()
  panel(
    'recover',
    heading('The graphics device stopped') +
      '<p>Reload to return to your last save. Auto adjusts the picture to reduce the load.</p><div class="flow">' +
      edge('autoRetry', 'Reload in Auto') +
      edge('retry', 'Reload') +
      '</div>',
  )
})
let awake
async function wake() {
  if (!touch || !navigator.wakeLock || awake || document.hidden) return
  try {
    awake = await navigator.wakeLock.request('screen')
    awake.addEventListener(
      'release',
      () => {
        awake = null
      },
      { once: true },
    )
  } catch {}
}
function resume(lock = true) {
  close()
  mode = 'playing'
  title.hidden = true
  hud.hidden = !showUI
  if (game) {
    game.size()
    game.draw(now, 0, true)
  }
  audio.open()
  wake()
  if (lock) controller.lock()
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
}
async function begin(entry = 'begin') {
  if (mode !== 'title' || menu) return
  mode = 'loading'
  if (stage && !parent.document.fullscreenElement) stage.immerse()
  if (touch) controller.sensors.sync()
  document.querySelector('.start').inert = true
  progress.hidden = false
  audio.unlock()
  try {
    game = await beginEngine()
    const preview = world.preview
    world.preview = null
    world.hour = 0.024
    if (saved) {
      skipBoat()
      Object.assign(player, {
        x: saved.x,
        z: saved.z,
        yaw: saved.yaw,
        pitch: saved.pitch,
        y: saved.terrace ? 18.03 : 1.64,
      })
      // Older saves may be standing in a new wall, the tank or the workbench.
      if (!saved.terrace && !world.can(player.x, player.z)) {
        if (player.x < -37 && player.z >= 16.4 && player.z <= 39.6) {
          const [, x, z, yaw, pitch] = places[11]
          Object.assign(player, { x, z, yaw, pitch })
        } else if (player.x > -32 && player.x < -19 && player.z > 24.4 && player.z < 28.7) {
          Object.assign(player, { x: -25.55, z: 27 })
        } else if (player.x > -10.5 && player.x < -7.8 && player.z > 20.3 && player.z < 23.6) {
          Object.assign(player, { x: -6.62, z: 21.98, yaw: Math.PI / 2, pitch: -0.12 })
        }
      }
      Object.assign(world, {
        terrace: !!saved.terrace,
        hour: saved.h,
        tie: saved.tie,
        print: saved.print,
        visits: saved.visits || [],
        haul: saved.haul || 0,
        board: saved.board,
        exhibited: saved.exhibited && !!art?.signed,
      })
    }
    world.signed = !!art?.signed
    if (entry === 'sail') replayLake()
    if (world.exhibited)
      world.hang(art).catch(() => {
        world.exhibited = false
      })
    if (entry === 'explore' || entry === 'camera') {
      if (entry === 'explore') options.guide = false
      const v = views[viewpoint],
        [, x, z, yaw, pitch] = places[v.i]
      skipBoat()
      world.terrace = v.i === 9
      Object.assign(player, { x, z, yaw, pitch, y: world.terrace ? 18.03 : 1.64 })
      world.hour = v.hour
      if (entry === 'camera') {
        startFlight()
        Object.assign(player, preview)
        world.zoom = 63 / preview.fov
      }
    }
    if (options.quality === '7680' && game.max < 7680)
      options.quality = game.max >= 3840 ? '3840' : '1920'
    started = true
    resume(false)
    progress.hidden = true
    document.querySelector('.start').inert = false
    tipUntil = now + 21
    if (world.photo) photoUI()
    performance.mark('sikri-playing')
    requestAnimationFrame(() => {
      game.stream()
      const chart = new Image()
      chart.fetchPriority = 'low'
      chart.src = '/art/map.webp'
    })
  } catch (err) {
    console.error(err)
    progress.classList.add('failed')
    $('loadlabel').textContent = 'Sikri could not open'
    progress.querySelector('small').innerHTML =
      '<br>Check your connection and hardware acceleration.<br><br>' + edge('retry', 'Try again')
  }
}
function panel(name, html, kind = '', returnTo = '') {
  if (playing()) {
    awake?.release().catch(() => {})
    controller.reset()
    vx = vz = 0
    persist()
    document.exitPointerLock?.()
  }
  $('notification').classList.remove('on')
  mode = started ? 'paused' : 'title'
  menu = name
  from = returnTo
  overlay.className = kind === 'medallion' || kind === 'choice' ? kind : ''
  overlay.hidden = false
  $('shade').hidden = kind === 'choice'
  hud.hidden = true
  overlay.innerHTML = '<div class="sheet ' + kind + '">' + html + '</div>'
  if (touch)
    for (const list of overlay.querySelectorAll('select')) {
      // Native pop-ups ignore the rotated iframe. Keep choices in the game.
      const step = document.createElement('button')
      step.type = 'button'
      step.className = 'stepOption'
      const show = () => {
        step.textContent = list.selectedOptions[0]?.textContent || ''
        step.setAttribute(
          'aria-label',
          list.parentElement.firstChild.textContent + ' · ' + step.textContent,
        )
      }
      step.onclick = (e) => {
        e.preventDefault()
        const choices = Array.from(list.options).filter((o) => !o.disabled && !o.hidden)
        if (!choices.length) return
        list.value = choices[(choices.indexOf(list.selectedOptions[0]) + 1) % choices.length].value
        list.dispatchEvent(new Event('input', { bubbles: true }))
      }
      list.addEventListener('input', show)
      list.hidden = true
      list.after(step)
      show()
    }
  overlay.scrollTop = 0
  if (!['craft', 'tie', 'weigh', 'pachisi'].includes(name)) audio.suspend()
}
function pause() {
  if (!started) return
  panel(
    'pause',
    heading('A Day in Sikri', locationName() + '  ·  ' + hourName(world.hour)) +
      '<div class="menu">' +
      button('resume', 'Resume', 'Esc') +
      button('guide', options.guide ? 'Hide the painter’s route' : 'Follow the painter’s route', 'N') +
      button('book', 'Sketchbook', 'B') +
      button('map', 'Map of Sikri', 'M') +
      button('wait', 'Change the hour', 'T') +
      button('camera', world.photo ? 'Leave photo mode' : 'Photo mode', 'L') +
      button('photo', 'Take a photograph', '8K') +
      button('settings', 'Settings & controls') +
      button('credits', 'Sources & credits') +
      button('sail', 'Replay the lake crossing') +
      button('home', 'Return to title') +
      '</div><div class="flow">' +
      edge('reset', 'Start a new day') +
      '</div>',
  )
}
function goBack() {
  if (menu === 'pachisi') {
    world.match = false
    persist()
    return resume()
  }
  if (menu === 'craft') {
    world.job = null
    return resume()
  }
  if (world.weigh) world.weigh = null
  if (playing()) {
    pause()
    return
  }
  if (!menu) return
  const prev = from
  if (prev === 'pause') pause()
  else if (prev === 'book') book()
  else if (!started) close()
  else resume()
}
function chooseHour() {
  panel(
    'wait',
    heading('Change the hour', 'The light over Sikri') +
      '<div class="menu">' +
      times.map(([name, h, subtitle], i) => button('hour-' + i, name, subtitle)).join('') +
      '</div><p>The city keeps your choices. Return to any hour as often as you like.</p>' +
      back(),
    '',
    menu === 'pause' ? 'pause' : '',
  )
}
function locationName() {
  return world.terrace ? 'Upper terrace' : area(player.x, player.z)
}
function zone(force = false) {
  const name = locationName(),
    label = hourName(world.hour)
  if (name !== currentZone || force || label !== $('zone').querySelector('em').textContent) {
    currentZone = name
    lastZone = now
    $('zone').querySelector('strong').textContent = name
    $('zone').querySelector('em').textContent = label
  }
  $('zone').classList.toggle('fade', now - lastZone > 5.2)
}
function replayLake() {
  if (world.photo) endFlight()
  clearConversation()
  controller.reset()
  targetHour = null
  low = false
  vx = vz = vy = altitude = 0
  Object.assign(world, {
    journey: 0,
    hour: 0.024,
    terrace: false,
    stroke: 0,
    drift: 0,
    pull: 0,
    oar: 0,
    castOff: now,
  })
  Object.assign(player, { x: -0.118, z: 72.96, y: 1.62, yaw: 0, pitch: 0.014, roll: 0 })
  world.boats[0].position.set(0, 0, 71.42)
  tipUntil = now + 21
  zone(true)
}
function skipBoat() {
  world.journey = 1
  Object.assign(player, { x: -0.72, z: 49.59, yaw: 0, pitch: 0.06, y: 1.64, roll: 0 })
  world.boats[0].position.set(0, 0, 55.18)
  world.stroke = 0
  world.pull = 0
}
function clearConversation() {
  actionKey = ''
  actionHint = ''
  $('hint').hidden = true
  lines = []
  dialog.hidden = true
  voice = ''
  speechEnd = 0
  world.speaking = ''
  cooldown = -25
}
function travel(i) {
  if (world.photo) endFlight()
  targetHour = null
  const [name, x, z, yaw, pitch] = places[i]
  if (player.z > 51) skipBoat()
  world.terrace = i === 9
  Object.assign(player, { x, z, yaw, pitch, y: world.terrace ? 18.03 : 1.64, roll: 0 })
  if (!world.terrace && !world.can(x, z)) {
    for (let k = 1; k < 160; k++) {
      const x1 = x + Math.cos(k) * k * 0.028,
        z1 = z + Math.sin(k) * k * 0.028
      if (world.can(x1, z1)) {
        player.x = x1
        player.z = z1
        break
      }
    }
  }
  altitude = vy = 0
  low = false
  vx = vz = 0
  clearConversation()
  zone(true)
  resume()
  persist()
}
function ceremony() {
  world.terrace = false
  if (player.z > 51) skipBoat()
  Object.assign(player, { x: 0, z: 7.36, y: 1.64, yaw: 0.065, pitch: 0.044 })
  altitude = vy = vx = vz = 0
  low = false
  world.hour = 0.697
  targetHour = 0.811
  resume()
  say('sunset')
  zone(true)
}
function say(id) {
  let list = readings[id]
  if (!list) return
  if (!world.visits.includes(id)) world.visits.push(id)
  if (id === 'printer') {
    world.print = true
    if (art && !art.signed) {
      art.border = 1
      rememberArt()
    }
  }
  if (id === 'silver') audio.foley('coin')
  if (['high', 'low'].includes(id)) audio.foley('rope')
  lines = list.slice()
  speechEnd = 0
  voice = id
  dialog.classList.toggle('mixing', id === 'holi' || id === 'templeCloth')
  if (id === 'music') cooldown = now
  if (id === 'sunset') cooldown = now
  subtitle()
}
function subtitle() {
  if (now < speechEnd) return
  if (!lines.length) {
    dialog.hidden = true
    world.speaking = ''
    voice = ''
    return
  }
  const [speaker, text] = lines.shift()
  world.speaking = speaker
  const wait = clamp(1.6 + text.length / 24, 2.55, 5.4)
  speechEnd = now + wait
  dialog.hidden = false
  dialog.querySelector('strong').textContent = speaker
  dialog.querySelector('span').textContent = text
}
function weigh() {
  clearConversation()
  world.weigh = { target: [3, 5, 6][Math.floor(Math.random() * 3)], mask: 0, hold: 0, motion: 0 }
  panel(
    'weigh',
    '<div class="eyebrow">The money changer</div><h2>Balance the silver</h2><p id="tilt" aria-live="polite">Add brass weights to the empty pan.</p><div class="flow">' +
      ['Small', 'Medium', 'Large'].map((word, i) => edge('weight-' + i, word)).join('') +
      back('Leave') +
      '</div>',
    'choice',
  )
  for (const b of overlay.querySelectorAll('.linebtn')) b.setAttribute('aria-pressed', 'false')
  audio.foley('coin')
}
function weight(i) {
  const s = world.weigh
  if (!s) return
  s.mask ^= 1 << i
  s.hold = 0
  audio.foley('coin')
  const b = overlay.querySelector('[data-action="weight-' + i + '"]')
  b.classList.toggle('on', !!(s.mask & (1 << i)))
  b.setAttribute('aria-pressed', b.classList.contains('on'))
  $('tilt').textContent =
    s.mask === s.target
      ? 'The pans are level.'
      : s.mask < s.target
        ? 'The silver is heavier. Add a little more.'
        : 'The brass is heavier. Take a little off.'
}
function interact() {
  const hit = encounter(world)
  if (actionKey === 'beat') return act('beat')
  if (actionKey === 'continue' || (voice && voice === hit?.[0])) {
    speechEnd = 0
    subtitle()
    return
  }
  if (!hit) {
    if (!dialog.hidden) {
      speechEnd = 0
      subtitle()
    }
    return
  }
  const id = hit[0]
  if (id === 'land') {
    skipBoat()
    return
  }
  if (id === 'ascend' || id === 'descend') return travel(id === 'ascend' ? 9 : 5)
  if (id === 'tie') {
    panel(
      'tie',
      heading('Where shall we tie it?', 'Karim   ·   Cloth printer') +
        '<p>The cart has to pass. Yusuf and his players need the shade.</p><div class="flow">' +
        edge('high', 'Raise it for the cart') +
        edge('low', 'Keep the musicians here') +
        edge('back', 'Walk on') +
        '</div>',
      'choice',
    )
  } else if (jobs[id] && !(id === 'printer' && world.print)) startJob(id)
  else if (id === 'gift') {
    if (world.exhibited) return book()
    if (!art?.signed) return
    world
      .hang(art)
      .then((shown) => {
        if (!shown) return
        world.exhibited = true
        persist()
        say('gift')
        audio.foley('page')
        Object.assign(player, { yaw: Math.atan2(player.x - 18.38, player.z - 27.43), pitch: 0.04 })
      })
      .catch(() => toast('The page could not be displayed. Reopen your book to try again.'))
  } else if (id === 'flower') {
    world.flowerAt = now
    world.visits.push(id)
    audio.foley('bell')
    persist()
  } else if (id === 'holi' || id === 'templeCloth') {
    if (id === 'holi') {
      world.holiAt = now
      audio.foley('oar')
    }
    say(id)
    persist()
  } else if (id === 'pearls' || id === 'saffron') {
    const first = !world.visits.includes(id)
    say(id)
    audio.foley(id === 'pearls' ? 'coin' : 'page')
    if (first) {
      toast(id === 'pearls' ? 'Pearl edging added to your book.' : 'Saffron added to your palette.')
      persist()
    }
  } else if (id === 'silver') weigh()
  else if (id === 'pachisi') matchPanel()
  else if (id === 'ceremony') ceremony()
  else if (id === 'book') book()
  else say(id)
}
function matchPanel() {
  world.match = true
  clearConversation()
  const board = (world.board ??= emptyBoard())
  const marker = (k) => (board.steps[k] === 36 ? 'home' : board.steps[k] + '/36')
  const piece = (k) =>
    board.steps[k] === 36
      ? ''
      : edge('piece-' + k, (k === 0 ? 'One dot' : 'Two dots') + '  ·  ' + marker(k))
  const choices = board.winner
    ? edge('again', 'Play again')
    : board.roll
      ? piece(0) + piece(1)
      : edge('throw', 'Throw cowries')
  const text = board.roll
    ? 'Move a red counter ' + board.roll + (board.roll === 1 ? ' space' : ' spaces')
    : board.winner === 1
      ? 'Red wins'
      : board.winner === 2
        ? 'Blue wins'
        : 'Pachisi'
  panel(
    'pachisi',
    '<div id="match"><div class="eyebrow">Turn ' +
      (board.turns + 1) +
      ' &nbsp; · &nbsp; Red ' +
      marker(0) +
      ' &nbsp; ' +
      marker(1) +
      '</div><h2>' +
      text +
      '</h2><p>' +
      board.note +
      '</p><div class="flow">' +
      choices +
      edge('rules', 'Rules') +
      back('Leave') +
      '</div><p id="rules" hidden>Pick a red counter by the dots on top. Each throw advances one counter. Land on blue to send it back to the start. Stars are safe. Both counters must travel 36 spaces. Extra steps count toward home.</p></div>',
    'choice',
  )
  audio.open()
}
function startJob(id) {
  clearConversation()
  const j = jobs[id]
  world.job = { id, start: now, count: 0, misses: 0, hit: -99, last: -99, cycle: -1 }
  panel(
    'craft',
    heading(j.verb, j.name) +
      '<div id="gauge"><div></div><i></i></div><p id="beathelp">Press as the pointer crosses the gold.</p><div class="flow">' +
      edge('strike', j.verb + (touch ? '' : '   ·   E')) +
      back('Leave') +
      '</div>',
    'choice',
  )
  audio.open()
}
function strike() {
  const a = world.job
  if (!a || a.finished) return
  const result = perform(a, now),
    j = jobs[a.id]
  if (result === 'wait') return
  if (result === 'miss') {
    audio.foley('step')
    $('beathelp').textContent = 'Just outside. Try the next pass.'
    return
  }
  audio.foley(a.id === 'dye' ? 'oar' : a.id === 'printer' ? 'rope' : 'coin')
  $('beathelp').textContent =
    result === 'done' ? j.reward : a.count + ' of ' + j.beats + '  ·  Keep going'
  if (result === 'done') a.finished = now
}
function jobFrame(dt) {
  const a = world.job
  now += dt
  const { value, zone } = pulse(a, now)
  $('gauge').children[0].style.width = zone * 100 + '%'
  $('gauge').children[1].style.left = 50 + value * 50 + '%'
  game.draw(now, dt)
  audio.tick(0)
  if (!a.finished || now - a.finished < 0.69) return
  world.job = null
  resume(false)
  say(a.id)
  if (art && !art.signed) {
    if (a.id === 'dye') art.palette = 4
    if (a.id === 'grind') art.gild = true
    rememberArt()
  }
  toast(jobs[a.id].reward)
  persist()
}
function guideHUD() {
  const goal = options.guide && commission(world, art)
  const panel = $('objective'),
    needle = $('compass')
  panel.hidden = !goal
  hud.classList.toggle('guided', !!goal)
  if (!goal) {
    needle.hidden = true
    return
  }
  const [name, right, angle] = lead(world, goal, now)
  const label = hourName(world.hour) + ' · ' + locationName()
  if (panel.children[0].textContent !== label) panel.children[0].textContent = label
  if (panel.children[1].textContent !== name) panel.children[1].textContent = name
  let hint = right
  if (right === 'F') hint = touch ? 'Tap the brush' : 'Press F to draw'
  if (right === 'B') hint = touch ? 'Open the book' : 'Open your book with B'
  if (right === 'E') hint = touch ? 'Tap below' : 'Press E'
  if (right === 'R') hint = touch ? 'Tap the bird' : 'Press R'
  if (panel.children[2].textContent !== hint) panel.children[2].textContent = hint
  needle.hidden = angle == null
  if (angle != null) {
    needle.children[0].style.left = clamp(50 + angle * 46, 1, 99) + '%'
    needle.children[1].textContent = Math.abs(angle) > 1.06 ? (angle > 0 ? '›' : '‹') : ''
    needle.children[1].style.left = angle > 0 ? '106%' : '-9%'
  }
}
function makeGuide() {
  if (!options.captions || !game || !world.people) return ''
  const a = world.people.voice
  const dx = a.x - player.x,
    dz = a.z - player.z,
    d = Math.hypot(dx, dz)
  const right = (dx * cos(player.yaw) - dz * sin(player.yaw)) / (0.01 + d),
    forward = -(dx * sin(player.yaw) + dz * cos(player.yaw)) / (0.01 + d)
  if (d < 4.6 || d > 35 || !dialog.hidden) return ''
  if (world.hour < 0.69 && now % 22 > 8) return ''
  const text = world.hour > 0.695 ? 'Singing' : 'A voice rehearsing'
  return Math.abs(right) > 0.34
    ? right > 0
      ? text + '  →'
      : '←  ' + text
    : text + (forward > 0 ? ' ahead' : ' behind')
}
function prompt() {
  let [id, label] = encounter(world) || []
  if (
    voice === 'music' ||
    (now - cooldown < 16 &&
      (['music', 'sunset', 'ceremony'].includes(id) ||
        (world.hour > 0.69 && Math.hypot(player.x, player.z) < 10)))
  ) {
    id = 'beat'
    label =
      'Tap a steady pulse ' + [0, 1, 2, 3].map((i) => (i < (world.pulses || 0) ? '◆' : '◇')).join('')
  } else if (
    !dialog.hidden &&
    player.z < 51 &&
    (lines.length || id === voice || (voice === 'holi' && id === 'templeCloth'))
  ) {
    id = 'continue'
    label = lines.length ? 'Continue' : 'Finish'
  }
  if (id !== actionKey || actionHint !== label) {
    actionKey = id
    actionHint = label
    $('hint').hidden = !label
    $('hint').innerHTML = label ? '<button data-action="act"><kbd>E</kbd>' + label + '</button>' : ''
  }
  $('flock').hidden = !world.terrace || !dialog.hidden
  if (touch) {
    hud.classList.toggle('rowing', player.z > 51 && !world.photo)
    const crouch = $('mobile').querySelector('[data-action=crouch]')
    if (crouch.getAttribute('aria-pressed') !== String(low))
      crouch.setAttribute('aria-pressed', String(low))
  }
  if (touch && $('run').dataset.boat !== String(player.z > 51)) {
    $('run').dataset.boat = String(player.z > 51)
    $('run').innerHTML = icon(player.z > 51 ? 'oar' : 'sprint')
    $('run').setAttribute('aria-label', player.z > 51 ? 'Pull hard' : 'Run')
  }
  guideHUD()
  const guide = $('compass').hidden ? makeGuide() : ''
  if ($('guide').textContent !== guide) $('guide').textContent = guide
  if (touch) $('controlsHint').textContent = ''
  else {
    const n =
      player.z > 51
        ? '<kbd>W</kbd> Row &nbsp; <kbd>A D</kbd> Steer &nbsp; <kbd>R</kbd> Pull hard'
        : now < tipUntil
          ? '<kbd>WASD</kbd> Walk &nbsp; <kbd>F</kbd> Sketch &nbsp; <kbd>M</kbd> Map' +
            (!document.pointerLockElement ? '<br>Click to look around' : '')
          : ''
    const hints = n
    if ($('controlsHint').dataset.value !== hints) {
      $('controlsHint').dataset.value = hints
      $('controlsHint').innerHTML = hints
    }
  }
}
function setTime(i) {
  if (player.z > 51) skipBoat()
  if (i === 3) {
    ceremony()
    return
  }
  targetHour = null
  world.hour = times[i][1]
  clearConversation()
  zone(true)
  resume()
}
function sign() {
  if (!art) return
  art.signed = true
  rememberArt()
  audio.open()
  audio.foley('ink')
  book()
}
function book() {
  const ret = menu === 'pause' ? 'pause' : ''
  if (!art) {
    panel(
      'book',
      heading('An empty page', 'The imperial workshop') +
        '<p class="quote">“I need a view of Sikri. You choose where I look first.”</p><p>You usually add colour to someone else’s design. Today the whole page is yours. Face a scene and sketch it with F or the brush. You can finish anywhere.</p><div class="flow">' +
        primary('sketch', 'Sketch this view') +
        back() +
        '</div>',
      '',
      ret,
    )
    return
  }
  const fg = [
    [-1, 'The view alone'],
    [0, 'The painter'],
    [1, 'Cloth merchants'],
    [2, 'Akbar'],
    [3, 'The musicians'],
  ]
  let ui =
    '<div class="split"><div class="letter"><canvas id="folio" aria-label="Your painted miniature"></canvas></div><div class="folio-controls">'
  ui += heading(
    art.signed ? 'Your first credit' : 'Compose your page',
    String(art.place + ' · ' + art.hour)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;'),
  )
  if (art.signed)
    ui +=
      '<p class="quote">“' +
      (art.subject === 0
        ? 'So you put yourself in the picture. Good.'
        : 'I put you there in the corner, just where you stood.') +
      '”</p><span class="label">Zohra   ·   Colourist</span><p>Two names in red ink. A page for the workshop, and the rest of the day is yours.</p><div class="flow">' +
      primary('saveArt', 'Save miniature') +
      edge('edit', 'Revise') +
      '</div>'
  else
    ui +=
      '<p>Drag a figure into place on the page. Choose who gets the foreground.</p>' +
      select('subject', 'Foreground', fg, art.subject) +
      slider('scale', 'Figure size', 180, 720, art.scale, 5) +
      slider('crop', 'Framing', 0, 1, art.crop, 0.01) +
      select(
        'palette',
        'Border',
        [
          [0, 'Malachite'],
          [1, 'Vermilion'],
          [2, 'Lapis'],
          [3, 'Leaf green'],
          ...(world.visits.includes('dye') ? [[4, 'Reva’s indigo']] : []),
          ...(world.visits.includes('saffron') ? [[5, 'Saffron']] : []),
          ...(world.visits.includes('holi') ? [[6, 'Tesu blossom']] : []),
        ],
        art.palette,
      ) +
      select(
        'layout',
        'Composition',
        [
          [0, 'Full view'],
          [1, 'Raised horizon'],
        ],
        art.layout,
      ) +
      (world.visits.includes('grind')
        ? select(
            'gild',
            'Ground gold',
            [
              [1, 'Dust the edges'],
              [0, 'None'],
            ],
            Number(art.gild || 0),
          )
        : '') +
      (world.visits.includes('silver')
        ? select(
            'silver',
            'Rosettes',
            [
              [0, 'Gold'],
              [1, 'Silver'],
            ],
            art.silver || 0,
          )
        : '') +
      (world.visits.includes('pearls')
        ? select(
            'pearls',
            'Outer margin',
            [
              [0, 'Ruled'],
              [1, 'Seed pearls'],
            ],
            Number(art.pearls || 0),
          )
        : '') +
      (world.print
        ? select(
            'border',
            'Printer’s block',
            [
              [0, 'Plain'],
              [1, 'Stamped'],
            ],
            art.border,
          )
        : '') +
      '<label class="control">Your name<input id="signature" type="text" data-key="name" maxlength="24" placeholder="Apprentice"></label><div class="flow">' +
      primary('sign', 'Sign the page') +
      edge('sketch', 'Redraw') +
      '</div>'
  ui += '<div class="flow">' + back(art.signed ? 'Continue exploring' : 'Back') + '</div></div></div>'
  panel('book', ui, 'medallion', ret)
  if ($('signature')) $('signature').value = art.name
  redraw = null
  const page = $('folio')
  const download = overlay.querySelector('[data-action="saveArt"]')
  if (download) download.disabled = true
  compose(page, art, rememberArt)
    .then((fn) => {
      if (page === $('folio')) {
        redraw = fn
        if (download) download.disabled = false
      }
    })
    .catch(() => toast('The illustration could not load. Reopen the book to retry.'))
}
let busy = false
async function sketch() {
  if (!game || busy) return
  if (art?.signed) {
    panel(
      'confirm',
      heading('Start another page?') +
        '<p>Save the signed page before replacing it. Your journey will continue.</p><div class="flow">' +
        edge('replace', 'Start another') +
        edge('book', 'Keep this page') +
        '</div>',
      'choice',
      'book',
    )
    return
  }
  busy = true
  try {
    const frame = await game.capture()
    const place = locationName()
    art = {
      url: study(frame),
      place,
      hour: hourName(world.hour),
      subject:
        place === 'Columned hall'
          ? 2
          : place === 'Anup Talao'
            ? 3
            : place === 'Cloth market' || place === 'Money changer'
              ? 1
              : -1,
      name: art?.name || '',
      x: 623,
      y: 1240,
      scale: 426,
      crop: 0.5,
      palette: world.visits.includes('dye') ? 4 : 0,
      gild: world.visits.includes('grind'),
      layout: 0,
      silver: world.visits.includes('silver') ? 1 : 0,
      pearls: world.visits.includes('pearls') ? 1 : 0,
      border: world.print ? 1 : 0,
      signed: false,
    }
    rememberArt()
    audio.foley('page')
    book()
  } catch (e) {
    console.error(e)
    toast('Could not save this view. Try another resolution.')
  } finally {
    busy = false
  }
}
async function photograph() {
  if (!game || busy) return
  busy = true
  toast('Preparing a full-resolution frame…', 7500)
  try {
    await new Promise((r) => setTimeout(r, 70))
    const frame = await game.capture(true)
    saveImage(frame, 'Akbar-' + frame.width + 'x' + frame.height + '.jpg', 'image/jpeg')
    toast(frame.width + ' × ' + frame.height + ' photograph saved')
  } catch {
    toast('This device could not create an 8K frame.')
  } finally {
    busy = false
  }
}
function startFlight() {
  restore = { ...player }
  world.photo = true
  world.zoom = 1
  player.roll = 0
  clearConversation()
  controller.reset()
}
function endFlight() {
  world.photo = false
  Object.assign(player, restore)
  restore = null
  controller.reset()
  photoUI()
}
function photoUI() {
  $('controlsHint').dataset.value = 'refresh'
  hud.classList.toggle('photo', !!world.photo)
  $('photoTools').hidden = !world.photo
  $('zoom').textContent = Number(world.zoom.toFixed(1)) + '×'
  $('controlsHint').innerHTML = touch
    ? ''
    : 'Fly <kbd>WASD</kbd> &nbsp; Rise <kbd>Space</kbd> &nbsp; Lower <kbd>C</kbd><br> Zoom <kbd>Wheel</kbd> &nbsp; Hide controls <kbd>H</kbd>'
}
function act(which) {
  if (!which) return
  if (mode === 'loading' && !['retry', 'flip', 'sound'].includes(which)) return
  if (!started && (which === 'nextView' || which === 'prevView')) {
    titleView(which === 'nextView' ? 1 : -1)
    beginEngine()
    return
  }
  if (!started && ['begin', 'explore', 'camera', 'sail'].includes(which)) return begin(which)
  if (which === 'autoRetry') {
    options.quality = 'auto'
    options.compact = true
    store('settings', options)
    location.reload()
    return
  }
  if (which === 'retry') {
    location.reload()
    return
  }
  if (menu === 'recover') return
  if (menu === 'pachisi' && ['again', 'throw', 'piece-0', 'piece-1', 'rules'].includes(which)) {
    if (which === 'rules') {
      $('rules').hidden = !$('rules').hidden
      return
    }
    if (which === 'again') world.board = emptyBoard()
    if (which === 'throw' && !world.board.roll) world.board.roll = throwShells()
    if (which.startsWith('piece-')) {
      playTurn(world.board, Number(which.at(-1)))
      if (world.board.winner === 1 && !world.visits.includes('pachisi')) world.visits.push('pachisi')
    }
    matchPanel()
    persist()
    audio.foley(which === 'throw' ? 'coin' : 'rope')
    return
  }
  if (which === 'strike') return strike()
  if (which === 'guide') {
    options.guide = !options.guide
    store('settings', options)
    if (menu === 'pause') return resume()
    toast(options.guide ? 'Following the painter’s route' : 'Free exploration')
    return
  }
  if (which === 'back') return goBack()
  if (which === 'sound') {
    options.mute = !options.mute
    soundIcon()
    store('settings', options)
    if (!options.mute) started ? audio.open() : audio.unlock()
    audio.setVolume()
    return
  }
  if (which === 'flip') {
    stage?.flip()
    return
  }
  if (which === 'fullscreen') {
    if (stage) {
      if (parent.document.fullscreenElement) parent.document.exitFullscreen().catch(() => {})
      else
        stage.immerse().then((ok) => {
          if (!ok) toast('Fullscreen is unavailable here.')
        })
      return
    }
    const req = document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen?.()
    if (!req) toast('Fullscreen is unavailable in this browser.')
    req?.catch(() => toast('Fullscreen is unavailable here.'))
    return
  }
  if (which === 'credits') return panel('credits', credits(), 'about', menu)
  if (which === 'settings') return panel('settings', settings(options, started), 'wide', menu)
  if (!started) return
  if (which === 'camera') {
    if (world.photo) endFlight()
    else {
      startFlight()
      photoUI()
    }
    showUI = true
    return resume()
  }
  if (which === 'closer' || which === 'wider' || which === 'zoom') {
    const step = which === 'closer' ? 1.14 : 1 / 1.14
    if (world.photo) {
      world.zoom =
        which === 'zoom'
          ? world.zoom >= 3.5
            ? 1
            : world.zoom + 0.5
          : clamp(world.zoom * step, 0.78, 5)
      photoUI()
    } else world.focus = world.focusLevel = clamp((world.focus || 2) * step, 1.1, 5)
    return
  }
  if (world.photo) {
    if (which === 'rise' || which === 'lower') {
      player.y = clamp(player.y + (which === 'rise' ? 1 : -1), -0.26, 36)
      return
    }
    if (which === 'act') return photograph()
    if (['jump', 'crouch', 'beat'].includes(which)) return
    if (which === 'hour-3' || which.startsWith('hour-')) {
      world.hour = times[Number(which.slice(5))][1]
      targetHour = null
      return resume()
    }
  }
  if (which.startsWith('weight-')) return weight(Number(which.slice(7)))
  switch (which) {
    case 'pause':
      pause()
      break
    case 'resume':
      resume()
      break
    case 'sail':
      replayLake()
      resume()
      break
    case 'home':
      persist()
      location.reload()
      break
    case 'reset':
      panel(
        'reset',
        heading('Begin again?') +
          '<p>This replaces the current day and page in this browser.</p><div class="flow">' +
          edge('restart', 'Begin again') +
          edge('back', 'Keep playing') +
          '</div>',
        'choice',
        'pause',
      )
      break
    case 'restart':
      store('journey', null)
      store('folio', null)
      location.reload()
      break
    case 'book':
      book()
      break
    case 'sketch':
      sketch()
      break
    case 'replace':
      world.unhang()
      world.signed = false
      art = null
      sketch()
      break
    case 'sign':
      sign()
      break
    case 'edit':
      world.unhang()
      art.signed = false
      book()
      rememberArt()
      break
    case 'saveArt':
      if (redraw) saveImage($('folio'), 'Sikri-the-imperial-workshop.png')
      break
    case 'map':
      panel('map', mapPage(player), 'medallion', menu === 'pause' ? 'pause' : '')
      break
    case 'wait':
      chooseHour()
      break
    case 'act':
      interact()
      break
    case 'sprint':
      if (player.z > 51 && !world.photo) return act('beat')
      controller.toggleRun()
      break
    case 'crouch':
      low = !low
      break
    case 'jump':
      if (altitude <= 0) vy = world.terrace ? 2.39 : 3.46
      break
    case 'hide':
      showUI = !showUI
      hud.hidden = !showUI
      break
    case 'photo':
      photograph()
      break
    case 'stats':
      options.stats = !options.stats
      store('settings', options)
      break
    case 'beat':
      if (world.terrace) {
        world.whistle(now)
        audio.foley('whistle')
        say('pigeons')
        persist()
        break
      }
      if (player.z > 51) {
        world.pull = Math.min(1.55, (world.pull || 0) + 0.81)
        audio.foley('oar')
        break
      }
      if (
        audio.tap() &&
        (voice === 'music' ||
          Math.hypot(player.x - world.people.voice.x, player.z - world.people.voice.z) < 10.1)
      ) {
        cooldown = -25
        say('encore')
      }
      break
    case 'high':
    case 'low':
      world.tie = which === 'high' ? 1 : 2
      resume()
      say(which)
      break
    default:
      if (which.startsWith('travel-')) travel(Number(which.split('-')[1]))
      if (which.startsWith('hour-')) setTime(Number(which.split('-')[1]))
  }
}
document.addEventListener('click', (e) => {
  const node = e.target.closest('[data-action]')
  if (
    node &&
    !node.disabled &&
    !(e.pointerType === 'touch' && ['jump', 'crouch'].includes(node.dataset.action))
  )
    act(node.dataset.action)
})
document.addEventListener('input', (e) => {
  const k = e.target.dataset.key
  if (!k) return
  const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value
  if (menu === 'book' && art) {
    art[k] = k === 'name' ? value : Number(value)
    redraw?.()
    rememberArt()
    return
  }
  options[k] = typeof options[k] === 'number' ? Number(value) : value
  if (k === 'motionLook' || k === 'tiltSteer')
    controller.sensors.sync().then((ok) => {
      if (!ok) {
        options.tiltSteer = options.motionLook = false
        store('settings', options)
        for (const control of overlay.querySelectorAll('[data-key=motionLook],[data-key=tiltSteer]'))
          control.checked = false
        toast('Motion unavailable. Use your thumbs to steer and look.')
      }
    })
  if (k === 'quality' && game) {
    game.size(!started && options.quality === '7680' ? '3840' : options.quality)
    game.draw(now, 0, true)
  }
  store('settings', options)
  audio.setVolume()
  soundIcon()
})
window.addEventListener('resize', () => {
  if (game) {
    game.size(!started && options.quality === '7680' ? '3840' : options.quality)
    game.draw(now, 0, true)
  }
})
window.addEventListener('pagehide', persist)
document.addEventListener('visibilitychange', () => {
  if (document.hidden && playing()) pause()
})
function advance(dt, keys) {
  const p = player
  if (p.z > 51) {
    if (cross(world, dt, keys, options.motion)) skipBoat()
    else if (Math.floor((world.stroke + 1) / 6.283) !== world.oar) {
      world.oar = Math.floor((world.stroke + 1) / 6.283)
      audio.foley('oar')
    }
    return 0
  }
  if (targetHour !== null) {
    const d = targetHour - world.hour
    if (Math.abs(d) < 0.002) {
      world.hour = targetHour
      targetHour = null
    } else world.hour += Math.sign(d) * Math.min(Math.abs(d), dt * 0.011)
  } else world.hour = Math.min(0.995, world.hour + dt / 766)
  let speed = low ? 1.84 : keys.run ? 5.35 : 3.14
  const L = Math.max(1, Math.hypot(keys.x, keys.z)),
    x = keys.x / L,
    z = keys.z / L
  vx = mix(vx, (x * cos(p.yaw) - z * sin(p.yaw)) * speed, 1 - Math.exp(-18 * dt))
  vz = mix(vz, (-z * cos(p.yaw) - x * sin(p.yaw)) * speed, 1 - Math.exp(-18 * dt))
  const length = Math.hypot(vx, vz) * dt,
    n = Math.ceil(length / 0.093) || 1,
    lastX = p.x,
    lastZ = p.z
  const free = (x, z) => {
    if (world.terrace) return world.onTerrace(x, z)
    const c = world.cart
    const dx = c.position.x - x,
      dz = c.position.z - z,
      a = c.rotation.y
    if (Math.abs(dx * cos(a) - dz * sin(a)) < 0.97 && Math.abs(dx * sin(a) + dz * cos(a)) < 1.46)
      return false
    return world.can(x, z)
  }
  for (let i = 0; i < n; i++) {
    const X = p.x + (vx * dt) / n,
      Z = p.z + (vz * dt) / n
    if (free(X, p.z)) p.x = X
    if (free(p.x, Z)) p.z = Z
  }
  vy -= 9.81 * dt
  altitude = Math.max(0, altitude + vy * dt)
  if (altitude === 0) vy = 0
  const moved = Math.hypot(p.x - lastX, p.z - lastZ)
  walk += moved
  const amount = options.motion ? Math.min(0.023, 0.016 * Math.hypot(vx, vz)) : 0
  const floor = world.terrace
    ? Math.max(Math.abs(p.x + 25.5), Math.abs(p.z + 23.67)) < 1.56
      ? 16.605
      : 16.34
    : 0
  p.y = mix(
    p.y,
    floor + (low ? 1.089 : 1.635) + altitude + amount * sin(walk * 6.58),
    1 - Math.exp(-21 * dt),
  )
  p.roll = amount * 0.132 * cos(walk * 3.29)
  if (
    !world.visits.includes('paint') &&
    now - speechEnd > 1 &&
    Math.hypot(p.x - 11.32, p.z - 21.59) < 3.44
  )
    say('paint')
  if (
    !world.visits.includes('sunset') &&
    world.hour > 0.741 &&
    world.hour < 0.866 &&
    Math.hypot(p.x, p.z) < 21
  )
    say('sunset')
  return moved
}
function frame(ms) {
  requestAnimationFrame(frame)
  const seconds = ms / 1000,
    elapsed = seconds - frameTimer,
    dt = clamp(elapsed, 0.001, 0.1)
  frameTimer = seconds
  const keys = controller.read(dt)
  if (mode === 'title' && game && !document.hidden && !menu) {
    if (seconds - lastView < 0.032) return
    lastView = seconds
    movieTime +=
      glide && options.motion ? Math.min(0.052, Math.max(0, seconds - (world.frameAt || seconds))) : 0
    world.frameAt = seconds
    shot(world, viewpoint, movieTime)
    game.draw(movieTime, 0)
    return
  }
  if (menu === 'pachisi' && !document.hidden) {
    now += dt
    game.draw(now, dt)
    audio.tick(0)
    return
  }
  if (menu === 'craft' && world.job && !document.hidden) {
    jobFrame(dt)
    return
  }
  if (menu === 'weigh' && world.weigh && !document.hidden) {
    now += dt
    game.draw(now, dt)
    audio.tick(0)
    const s = world.weigh
    if (s.mask === s.target) {
      s.hold += dt
      if (s.hold > 1.22) {
        world.weigh = null
        resume(false)
        say('silver')
        if (art && !art.signed) {
          art.silver = 1
          rememberArt()
        }
        toast('Silver rosettes added to your palette.')
        persist()
      }
    }
    return
  }
  if (!playing() || !game || document.hidden) return
  if (world.photo) {
    fly(world, keys, dt)
    game.draw(now, 0)
    audio.tick(0)
    return
  }
  now += dt
  const moved = advance(dt, keys)
  audio.tick(altitude ? 0 : moved)
  zone()
  subtitle()
  prompt()
  game.draw(now, dt)
  if (now - saveAt > 3) {
    saveAt = now
    persist()
  }
  if (elapsed < 0.8) frames.push(1000 * elapsed)
  if (seconds - lastPerf >= 1 && frames.length) {
    const times = frames.sort((a, b) => a - b)
    fps = (1000 * times.length) / times.reduce((a, b) => a + b, 0)
    avg = times[Math.floor(0.95 * times.length)]
    lastPerf = seconds
    $('stats').textContent = options.stats
      ? Math.round(fps) +
        ' FPS   p95 ' +
        avg.toFixed(1) +
        ' ms\n' +
        canvas.width +
        ' × ' +
        canvas.height +
        '   ' +
        (world.textures || 'Base textures')
      : ''
    if (times.length >= 8) game.adjust(fps)
    frames = []
  }
}
requestAnimationFrame(frame)
if (!navigator.connection?.saveData) beginEngine()
if (location.hostname === '127.0.0.1')
  window.sikri = {
    world,
    options,
    act,
    travel,
    get engine() {
      return game
    },
    get mode() {
      return mode
    },
    get menu() {
      return menu
    },
    get art() {
      return art
    },
    get fps() {
      return fps
    },
  }
