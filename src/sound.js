// Original phrase. Schedule against the audio clock so a slow frame never changes the pulse.
const limit = (x) => Math.max(0, Math.min(1, x))
const notes = [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8, 2]
export const defaultMusic = 0.35
export function score(world, options) {
  let c,
    out,
    music,
    melody,
    pan,
    wet,
    noise,
    stepIndex = 0,
    beat = 0,
    next = 0,
    foot = 0,
    encore = 0,
    pulses = [],
    last = -1,
    conducted = -1,
    inConversation = false,
    downbeat = 0,
    sungUntil = 0
  const stems = {}
  async function overture() {
    // The same seam and start time keep all parts in phase even after suspension.
    try {
      const files = await Promise.all(
        ['garden', 'breeze', 'hands'].map(async (name) => {
          const response = await fetch('/audio/' + name + '.mp3')
          if (!response.ok) throw Error(name)
          const samples = await c.decodeAudioData(await response.arrayBuffer())
          return [name, samples]
        }),
      )
      const duration = Math.min(108, ...files.map(([, b]) => b.duration))
      downbeat = c.currentTime + 0.12
      for (const [name, buffer] of files) {
        const part = c.createBufferSource()
        part.buffer = buffer
        part.loop = true
        part.loopEnd = duration
        stems[name] = gain(music, 0)
        part.connect(stems[name])
        part.start(downbeat)
      }
      next = downbeat
      beat = 0
    } catch (e) {
      console.warn('Using the acoustic sketch', e)
    }
  }
  const loops = {},
    bank = {},
    cache = new Map()
  function gain(to, level = 1) {
    const g = c.createGain()
    g.gain.value = level
    g.connect(to)
    return g
  }
  // Unlock on the input event, even when loading takes longer than the
  // browser's user activation window. Fetch the recordings once we can play.
  function unlock() {
    try {
      c ??= new AudioContext()
      if (c.state !== 'running') c.resume().catch(() => {})
    } catch {}
  }
  async function open() {
    unlock()
    if (!c) return
    if (out) {
      setVolume()
      return
    }
    out = gain(c.destination, 0)
    music = gain(out, 0)
    overture()
    setVolume()
    pan = c.createStereoPanner()
    pan.connect(music)
    melody = gain(pan, 0.46)
    const echo = c.createConvolver(),
      ir = c.createBuffer(2, Math.floor(c.sampleRate * 1.81), c.sampleRate)
    for (let i = 0; i < 2; i++) {
      const a = ir.getChannelData(i)
      for (let j = 0; j < a.length; j++) a[j] = (Math.random() - 0.5) * Math.pow(1 - j / a.length, 3.4)
    }
    echo.buffer = ir
    wet = gain(music, 0.32)
    echo.connect(wet)
    melody.connect(echo)
    noise = c.createBuffer(1, Math.round(c.sampleRate * 0.25), c.sampleRate)
    const n = noise.getChannelData(0)
    for (let i = 0; i < n.length; i++) n[i] = (Math.random() - 0.5) * (1 - i / n.length) ** 4
    next = c.currentTime + 0.14
    for (let name of ['lake', 'birds', 'bazaar', 'wood']) {
      try {
        const file = await fetch('/audio/' + name + '.mp3')
        const data = await c.decodeAudioData(await file.arrayBuffer())
        bank[name] = data
        if (name === 'wood') continue
        const node = c.createBufferSource()
        node.buffer = data
        node.loop = true
        loops[name] = gain(out, 0)
        node.connect(loops[name])
        node.start()
      } catch {}
    }
  }
  // Both the live melody and the three recorded parts share this bus.
  // A shorter attack lets speech through, then the accompaniment returns gradually.
  function balanceMusic() {
    if (!music) return
    inConversation = Boolean(world.speaking)
    const level = (options.music ?? defaultMusic) * 0.75
    music.gain.setTargetAtTime(
      level * (inConversation ? 0.63 : 1),
      c.currentTime,
      inConversation ? 0.09 : 0.32,
    )
  }
  function setVolume() {
    balanceMusic()
    if (out) out.gain.setTargetAtTime(options.mute ? 0 : options.volume * 0.67, c.currentTime, 0.086)
  }
  function string(freq, g, when = 0, to = melody, life = 3.3) {
    if (!c) return
    let b = cache.get(freq)
    if (!b) {
      const rate = 32000
      b = c.createBuffer(1, rate * 4, rate)
      const a = b.getChannelData(0),
        ps = (2 * Math.PI * freq) / rate
      for (let i = 0; i < a.length; i++) {
        const t = i / rate,
          z = ps * i
        let y = 0
        for (let j = 1; j < 12; j++) {
          y +=
            (Math.sin(z * j * (1 + j * j * 0.000035) + 0.09 * Math.sin(z * 0.002)) *
              Math.sin(j * 1.3) *
              Math.exp(-t * (1.28 + j * 0.48))) /
            j ** 0.85
        }
        a[i] =
          (0.76 * y + 0.089 * Math.sin(z * 1.005) * Math.exp(-t)) *
          (1 - Math.exp(-t * 440)) *
          (1 - t / 4)
      }
      cache.set(freq, b)
    }
    const node = c.createBufferSource(),
      env = gain(to, g)
    node.buffer = b
    node.connect(env)
    const at = c.currentTime + when
    env.gain.setValueAtTime(g, at)
    env.gain.exponentialRampToValueAtTime(0.0003, at + life)
    node.start(at)
    node.stop(at + life + 0.06)
    node.onended = () => env.disconnect()
  }
  // A wordless vowel, two evolving formants and hand-shaped pitch slides.
  function sing(from, target, when, duration) {
    sungUntil = c.currentTime + when + duration * 0.78
    const start = c.currentTime + when,
      amp = gain(melody, 0.0001)
    amp.gain.setValueAtTime(0.0001, start)
    amp.gain.linearRampToValueAtTime(0.079, start + 0.126)
    amp.gain.setTargetAtTime(0.0001, start + duration * 0.68, 0.122)
    const o = c.createOscillator()
    o.type = 'sawtooth'
    o.frequency.setValueAtTime(from, start)
    o.frequency.exponentialRampToValueAtTime(target, start + 0.171)
    const vib = c.createOscillator()
    vib.frequency.value = 4.64
    const depth = gain(o.frequency, 1.98)
    vib.connect(depth)
    for (const [f, q, level] of [
      [320, 1.35, 0.79],
      [710, 7, 0.72],
      [1080, 9, 0.6],
      [2380, 12, 0.15],
    ]) {
      const filter = c.createBiquadFilter()
      filter.type = 'bandpass'
      filter.Q.value = q
      filter.frequency.setValueAtTime(f * 0.94, start)
      filter.frequency.linearRampToValueAtTime(f * 1.045, start + duration)
      o.connect(filter)
      filter.connect(gain(amp, level))
    }
    for (const node of [o, vib]) {
      node.start(start)
      node.stop(start + duration + 0.41)
    }
    o.onended = () => {
      amp.disconnect()
      depth.disconnect()
    }
  }
  function thud(vol = 0.2, when = 0, freq = 146, to = out) {
    if (!c) return
    const n = c.createOscillator(),
      e = gain(to, vol),
      t = c.currentTime + when
    n.frequency.setValueAtTime(freq, t)
    n.frequency.exponentialRampToValueAtTime(freq * 0.595, t + 0.107)
    e.gain.setValueAtTime(vol, t)
    e.gain.exponentialRampToValueAtTime(0.0001, t + 0.28)
    n.connect(e)
    n.start(t)
    n.stop(t + 0.31)
    n.onended = () => e.disconnect()
  }
  function foley(what) {
    if (!out) return
    if (what === 'bell') {
      // One small brass bell, quiet and slightly inharmonic.
      for (const [hz, peak, decay] of [
        [824, 0.04, 1.56],
        [1631, 0.016, 1.1],
        [2264, 0.009, 0.58],
        [3402, 0.004, 0.26],
      ]) {
        const at = c.currentTime + 0.31,
          o = c.createOscillator(),
          g = gain(out, 0)
        o.frequency.value = hz
        g.gain.setValueAtTime(0, at)
        g.gain.linearRampToValueAtTime(peak, at + 0.005)
        g.gain.exponentialRampToValueAtTime(0.00001, at + decay)
        o.connect(g)
        o.start(at)
        o.stop(at + decay)
        o.onended = () => g.disconnect()
      }
      return
    }
    if (what === 'whistle') {
      for (const t of [c.currentTime, c.currentTime + 0.27]) {
        const o = c.createOscillator(),
          g = gain(out, 0)
        o.frequency.setValueAtTime(1117, t)
        o.frequency.exponentialRampToValueAtTime(1710, t + 0.107)
        o.frequency.exponentialRampToValueAtTime(1425, t + 0.215)
        g.gain.linearRampToValueAtTime(0.056, t + 0.062)
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.241)
        o.connect(g)
        o.start(t)
        o.stop(t + 0.25)
      }
      return
    }
    if (what === 'oar') {
      const n = c.createBufferSource(),
        f = c.createBiquadFilter(),
        g = gain(out, 0.105)
      n.buffer = noise
      n.playbackRate.value = 0.37 + Math.random() * 0.075
      f.type = 'bandpass'
      f.Q.value = 0.75
      f.frequency.setValueAtTime(580, c.currentTime)
      f.frequency.exponentialRampToValueAtTime(1860, c.currentTime + 0.36)
      n.connect(f)
      f.connect(g)
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.59)
      n.start()
      thud(0.084, 0.05, 128)
      return
    }
    if (what === 'rope' && bank.wood) {
      const n = c.createBufferSource()
      n.buffer = bank.wood
      n.connect(gain(out, 0.36))
      n.start()
      return
    }
    if (what === 'coin' || what === 'ink' || what === 'page') {
      string(what === 'coin' ? 879 : 294, 0.23, 0, out)
      string(what === 'ink' ? 588 : 441, 0.14, 0.144, out)
    }
    if (what === 'step' || what === 'page') {
      if (what === 'step') thud(0.061, 0, 127 + 40 * Math.random())
      const n = c.createBufferSource(),
        f = c.createBiquadFilter()
      n.buffer = noise
      f.type = 'lowpass'
      f.frequency.value = what === 'step' ? 1470 : 2890
      n.playbackRate.value = what === 'step' ? 0.87 + Math.random() * 0.43 : 0.35
      n.connect(f)
      f.connect(gain(out, 0.119))
      n.start()
    }
  }
  function tap(stamp = performance.now()) {
    // Judge the physical presses on the input timeline. An AudioContext can
    // be suspended or stalled while the browser is still delivering input.
    const t = stamp / 1000
    if (c) thud(0.38, 0, 188)
    pulses = pulses.filter((k) => t - k < 2.57)
    if (!pulses.length || t - pulses.at(-1) > 0.22) pulses.push(t)
    world.pulses = pulses.length
    if (pulses.length >= 4) {
      const a = pulses.slice(-4),
        gap = (a[3] - a[0]) / 3
      if (gap > 0.28 && gap < 0.82 && a.slice(1).every((t, i) => Math.abs(t - a[i] - gap) < 0.142)) {
        world.pulses = 4
        const audioTime = c?.currentTime ?? 0
        encore = audioTime + 15
        beat = 0
        next = audioTime + 0.08
        pulses = []
        return true
      }
    }
    return false
  }
  function tick(distance) {
    if (!pulses.length || performance.now() / 1000 - pulses.at(-1) > 1) world.pulses = 0
    if (!c || c.state !== 'running') return
    const t = c.currentTime,
      p = world.player,
      voice = world.people?.voice || { x: 0, z: 54 },
      dx = voice.x - p.x,
      dz = voice.z - p.z
    const d = Math.hypot(dx, dz),
      sunset = world.hour > 0.695,
      dark = world.hour > 0.9
    if (inConversation !== Boolean(world.speaking)) balanceMusic()
    world.singing = t < sungUntil
    const ensemble = !!stems.garden
    if (ensemble && t - conducted > 0.085) {
      conducted = t
      const market = limit(1 - Math.hypot(p.x, p.z - 37) / 23)
      const singer = limit(1 - d / 17)
      const stroke = limit((p.z - 43) / 15)
      const respond = encore > t
      const hush = (dark ? 0.73 : 1) * (p.x < -34 ? 0.56 : 1) * (world.match || world.job ? 0.69 : 1)
      const swell = (part, v) => stems[part].gain.setTargetAtTime(v * hush, t, 0.74)
      swell('garden', 0.89 + 0.16 * stroke + 0.09 * singer)
      swell(
        'breeze',
        (0.74 + 0.31 * stroke + 0.22 * singer + 0.14 * Number(sunset)) * (respond ? 0.5 : 1),
      )
      swell('hands', 0.46 + 0.72 * market + 0.36 * singer + 0.36 * Number(respond))
    }
    const volume =
      (ensemble ? (encore > t ? 0.46 : 0.17) * limit(1 - d / 14) : 1) *
      (p.x < -34 ? 0.17 : 1) *
      (0.175 + 0.64 / (1 + (d / (sunset ? 15 : 7)) ** 1.67)) *
      (dark ? 0.61 : 1)
    melody.gain.setTargetAtTime(volume, t, 0.16)
    pan.pan.setTargetAtTime((0.81 * (Math.cos(p.yaw) * dx - Math.sin(p.yaw) * dz)) / (1 + d), t, 0.21)
    wet.gain.setTargetAtTime(p.z < -26 || world.tie === 1 ? 0.54 : 0.25, t, 0.19)
    for (const [k, g] of Object.entries(loops)) {
      const amount =
        k === 'lake'
          ? Math.max(limit((p.z - 42) / 10), 0.52 * limit(1 - Math.hypot(p.x, p.z) / 25))
          : k === 'birds'
            ? dark
              ? 0.024
              : 0.27
            : limit(1 - Math.hypot(p.x, p.z - 37) / 26) * (dark ? 0.12 : 0.38)
      g.gain.setTargetAtTime(amount, t, 0.4)
    }
    if (distance > 0) {
      foot += distance
      if (foot > 0.924) {
        foot = 0
        foley('step')
      }
    }
    if (ensemble) {
      // A quieter answer from the player beside the pool, in time with the six-beat phrase.
      const eighth = 0.375
      const step = Math.max(0, Math.ceil((t - downbeat) / eighth))
      if (beat < step - 1 || beat > step + 2) beat = step
      while (downbeat + beat * eighth < t + 0.12) {
        const wait = Math.max(0, downbeat + beat * eighth - t),
          i = beat % 24
        if (d < 14 && (encore > t || sunset)) {
          if (i === 0 || i === 12) sing(138.59, 146.83, wait, 2.04)
          if (i === 6 || i === 18) sing(196, 220, wait, 1.42)
          if (encore > t && i % 3 === 0)
            string([293.66, 440, 587.33, 659.26, 587.33, 440, 329.63, 293.66][i / 3], 0.29, wait)
        }
        beat++
      }
      return
    }
    if (last !== sunset) {
      last = sunset
      beat = 0
      next = t + 0.04
    }
    if (t - next > 0.26) next = t
    while (next < t + 0.135) {
      const wait = Math.max(0, next - t),
        a = beat % 32
      if (beat % 4 === 0) string([73.5, 110.25, 147, 147][(beat >> 2) % 4], 0.32, wait)
      if (beat % 2 === 0 && (!dark || a < 16)) {
        const phrase = [0, 2, 4, 3, 2, 1, 0, 1, 2, 3, 5, 4, 3, 2, 1, sunset ? 0 : -1]
        const key = phrase[a / 2]
        if (key >= 0) string(294 * notes[key], 0.115, wait)
      }
      if (a === 0 || a === 4 || a === 8 || a === 12 || ((sunset || encore > t) && a % 4 === 0)) {
        const key = [0, 2, 4, 3, 5, 4, 2, 0][a / 4]
        sing(147 * notes[Math.max(0, key - 1)], 147 * notes[key], wait, a === 28 ? 2.31 : 1.67)
      }
      if (sunset || encore > t || (world.tie && d < 11)) {
        if ([0, 3, 4, 7, 9, 12].includes(a % 16))
          thud(a % 4 ? 0.145 : 0.24, wait, a % 4 ? 225 : 119, melody)
        if (encore > t && a % 2) string(441 * notes[a % 6], 0.18, wait)
      }
      next += 0.545
      beat++
    }
  }
  return { unlock, open, setVolume, foley, tap, tick, suspend: () => c?.suspend() }
}
