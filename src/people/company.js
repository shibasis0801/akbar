import * as T from 'three'
import { Batch, v, dice, PI, TAU, sin, cos, clamp } from '../geometry.js'
import { citizen, rigged, portrait, simplify } from './cast.js'
import { shadow, pose, clips, jointAt, bone } from './rig.js'
import { expressions, expressive, eyeContact } from './expression.js'

export function company(scene, m, world, time) {
  const tailors = [
    ['court', 0x397779],
    ['', 0xf8deb1],
    ['woman', 0xa43224],
    ['', 0xb94228],
    ['', 0x235980],
    ['court', 0xe79c37],
    ['elder', 0xe9dcc2],
    ['emperor', 0xffe3a7],
    ['friar', 0x302b29],
    ['woman', 0x275452],
    ['', 0xbb8164],
    ['court', 0x9a3a21],
  ]
  const r = dice(631),
    actors = [],
    all = {},
    body = new T.Object3D()
  const outfits = tailors.map(() => [])
  const add = (k, x, z, a = 0, loop = 'stand', name = '', scale = 0.94 + r() * 0.133) => {
    const p = { k, x, y: 0, z, a, loop, name, scale, seed: r() * 71, slot: 0 }
    if (name) all[name] = p
    outfits[k].push(p)
    actors.push(p)
    return p
  }
  add(1, -0.18, 52.9, PI, 'laugh', 'boatman')
  add(4, -5.93, 56.38, -1.3, 'gesture', 'voice')
  add(11, -2.42, 37, -1.32, 'explain', 'printer')
  add(9, -5.32, 40.84, -1.51, 'gesture', 'dyer')
  add(5, -9.17, 32.31, PI, 'explain', 'cashier')
  add(0, 11.32, 21.59, -2.36, 'gesture', 'colourist')
  add(6, 16.69, 24.34, 0.93, 'explain', 'reader')
  add(10, 15.54, 23.69, -1.95, 'gesture', 'scribe')
  add(6, -2.1, -34, 1.61, 'gesture', 'jurist')
  add(8, -4.89, -33.89, -1.5, 'explain', 'jesuit')
  add(1, -2.11, -32.45, 0.84, 'explain', 'pandit')
  add(0, -5.74, -32.21, -0.88, 'stand', 'interpreter')
  add(7, -3.86, -35.49, 2.7, 'stand', 'akbar', 1.027)
  add(11, -18.39, -17.9, -0.62, 'gesture', 'brother')
  add(4, -17.12, -18.55, 1.96, 'stand', 'clerk')
  add(3, 1, 47.0, 0, 'stand', 'hauler')
  add(5, -41.7, 2.62, 1.29, 'stand', 'guest')
  add(1, 1.8, 1.75, 2.43, 'stand', 'attendant')
  add(3, 34.21, -2.3, PI, 'gesture', 'court')
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const z = 32.6 + i * 4.73
      if (!(s < 0 && i === 2)) add([1, 5, 2, 0][i], s * 5.08, z - 0.22, (s * PI) / 2, 'gesture')
      if (!(s < 0 && i === 1)) add([2, 1, 4, 9][i], s * 2.44, z + 0.63, -s * 1.23, 'stand')
    }
  }
  const gathering = (x, z, num, radius) => {
    for (let j = 0; j < num; j++) {
      const a = (j * TAU) / num + x,
        id = [1, 2, 3, 4, 5, 0, 9, 11, 10][Math.floor(9 * r())],
        X = x + sin(a) * radius,
        Z = z + cos(a) * radius
      if (world.can(X, Z)) add(id, X, Z, a, ['stand', 'explain', 'stand', 'gesture'][j % 4])
    }
  }
  for (const [x, z, n] of [
    [-6, 18, 3],
    [16, 9, 2],
    [-13, 46, 3],
    [11, 34, 3],
    [-12, 23, 4],
    [5, -22, 3],
    [3, -33, 4],
    [-9, -19, 4],
    [-21, -22, 4],
    [-32, 0, 2],
    [-39, -6, 3],
    [-43, 7, 2],
    [30, -3, 4],
    [37, -2, 3],
    [24, 5, 2],
    [-22, 39, 3],
    [8, 47, 2],
    [-12, -37, 3],
    [17, -31, 4],
    [-27, 18, 3],
  ])
    gathering(x, z, n, 1.05)
  const walks = []
  function walk(x, z, dx, dz, count) {
    for (let i = 0; i < count; i++) {
      const p = add(
        [3, 1, 2, 5, 4, 9, 0, 10, 11][Math.floor(r() * 9)],
        x,
        z,
        0,
        i % 2 ? 'walk' : 'stroll',
      )
      walks.push({ p, x, z, dx, dz, offset: (i + r() * 0.5) / count, len: Math.hypot(dx, dz) })
    }
  }
  walk(-1.36, 48.5, 0.15, -30.8, 4)
  walk(0.42, 18, 0.07, 31, 4)
  walk(-16.5, 16.31, 34, 0, 5)
  walk(-15, -16.53, 30, 0, 4)
  walk(-16.05, 15, 0, -29, 4)
  walk(17, -18.6, 0, 34, 4)
  walk(0, -19, 0, 38, 1)
  walk(16.8, -19, 27, 0, 3)
  walk(-32, 22, 0, -25, 3)
  walk(-39, 2, 20, 0, 2)
  const drummer = add(3, -4.25, 55, 0, 'explain', 'drummer', 0.987)
  const speakers = {
    Yusuf: 'voice',
    Karim: 'printer',
    Boatman: 'boatman',
    Reva: 'dyer',
    Zohra: 'colourist',
    'Money changer': 'cashier',
    'Sanskrit reader': 'reader',
    'Persian scribe': 'scribe',
    Jesuit: 'jesuit',
    'Muslim jurist': 'jurist',
    Pandit: 'pandit',
    Interpreter: 'interpreter',
    Jalal: 'clerk',
    Hamid: 'brother',
    Petitioner: 'court',
    Traveller: 'guest',
  }
  const control = {
    declare: 'attribute vec4 track; uniform float chronos; varying float finery;\n',
    slot: 'float rigSlot=track.x; float rigPhi=track.y; finery=track.z;',
    before: '',
  }
  const uniforms = (s) => {
    s.uniforms.chronos = time
    s.uniforms.reunion = { value: 0 }
  }
  const depth = shadow('citizens', control, null, uniforms)
  const materials = [true, false].map((near) => {
    const mat = new T.MeshStandardMaterial({
      map: m.tex.linen,
      vertexColors: true,
      roughness: 0.81,
      side: T.DoubleSide,
    })
    mat.onBeforeCompile = (s) => {
      uniforms(s)
      portrait(s, m)
      pose(s, near ? expressive(control) : control)
      if (near) eyeContact(s)
    }
    mat.customProgramCacheKey = () => (near ? 'portrait-near' : 'portrait-far')
    return m.bounced(mat)
  })
  const groups = outfits.map((list, k) => {
    const b = new Batch(),
      seed = 0.62 * k + 0.35
    citizen(b, 0, 0, 0, seed, 1, tailors[k][1], null, tailors[k][0])
    const first = rigged(b, seed)
    return [expressions(first), simplify(first), simplify(first, true)].map((g, i) => {
      g.setAttribute('track', new T.InstancedBufferAttribute(new Float32Array(4 * list.length), 4))
      const mesh = new T.InstancedMesh(g, materials[i ? 1 : 0], list.length)
      mesh.castShadow = mesh.receiveShadow = true
      mesh.customDepthMaterial = depth
      mesh.frustumCulled = false
      mesh.name = 'Costume ' + k + ' LOD ' + i
      scene.add(mesh)
      return mesh
    })
  })
  const contact = document.createElement('canvas')
  contact.width = 128
  contact.height = 128
  const ctx = contact.getContext('2d'),
    grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, '#1e1009c9')
  grad.addColorStop(0.38, '#1e10096f')
  grad.addColorStop(1, '#1e100900')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 128, 128)
  const shade = new T.InstancedMesh(
    new T.PlaneGeometry(1.19, 0.92).rotateX(-PI / 2),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(contact),
      transparent: true,
      depthWrite: false,
    }),
    actors.length,
  )
  shade.frustumCulled = false
  scene.add(shade)
  world.people = all
  const frustum = new T.Frustum(),
    matrix = new T.Matrix4(),
    sphere = new T.Sphere(v(), 1.45)
  function animate(camera, t) {
    camera.updateMatrixWorld()
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    frustum.setFromProjectionMatrix(matrix)
    for (const { p, x, z, dx, dz, offset, len } of walks) {
      const c = clips[p.loop]
      const s = (offset * 2 + (t * (c.stride / c.seconds) * p.scale) / len) % 2
      p.x = x + dx * (1 - Math.abs(s - 1))
      p.z = z + dz * (1 - Math.abs(s - 1))
      p.a = Math.atan2(-dx, -dz) + (s > 1 ? PI : 0)
      if (Math.abs(dx) < 0.5 && Math.abs(x) > 0.21) p.x += s > 1 ? 0.31 : -0.31
      if (Math.abs(dz) < 0.1) p.z += s > 1 ? 0.34 : -0.34
      if (x === 0 && world.hour > 0.68) {
        p.x = -15.62
        p.z = 11 - 22 * (1 - Math.abs(s - 1))
      }
      if (Math.abs(x) < 2 && z > 10 && p.z > 33 && p.z < 42 && world.tie === 2) p.x += 0.56
      // Leave room for the player, the singers and the cart when paths cross.
      const across = dx === 0 && x === 0
      if (!across) {
        for (const obstacle of [world.player, all.voice, world.cart.position]) {
          const diffX = p.x - obstacle.x,
            diffZ = p.z - obstacle.z
          const distance = obstacle === world.cart.position ? 1.48 : 0.76
          if (Math.abs(diffZ) > distance || Math.abs(diffX) > distance) continue
          const side = Math.abs(dx) < Math.abs(dz) ? 'x' : 'z'
          const offset = p[side] - obstacle[side]
          const adjustment = (distance - Math.hypot(diffX, diffZ)) * (offset < 0 ? -1 : 1)
          if (
            Math.hypot(diffX, diffZ) < distance &&
            world.can(p.x + (side === 'x' ? adjustment : 0), p.z + (side === 'z' ? adjustment : 0))
          )
            p[side] += adjustment
        }
      }
    }
    const voice = all.voice
    const spot =
      world.hour > 0.69
        ? [0, -1.22, PI]
        : world.tie === 1
          ? [-9.6, 37.43, -1.7]
          : world.tie === 2
            ? [-1.4, 38.57, 0.25]
            : world.hour > 0.09
              ? [-2.33, 35.16, PI]
              : [-6.19, 56.2, -1.41]
    ;[voice.x, voice.z, voice.a] = spot
    for (const [p, i] of [
      [voice, 1],
      [all.boatman, 0],
    ]) {
      if (p.z > 51) {
        p.y = 0.146 + world.boats[i].position.y
        if (i === 0) p.z = world.boats[0].position.z - 1.81
      } else p.y = 0
    }
    const drummerSpot =
      world.hour > 0.69
        ? [-1.72, -0.52, 3.97]
        : world.tie === 1
          ? [-10.65, 36.58, -1.47]
          : world.tie === 2
            ? [-1.96, 36.25, -2.1]
            : [-5.54, 57.62, -1.28]
    ;[drummer.x, drummer.z, drummer.a] = drummerSpot
    drummer.y = drummer.z > 51 ? 0.146 + world.boats[1].position.y : 0
    world.drum.position.set(
      drummer.x - 0.319 * sin(drummer.a),
      drummer.y + 0.946 + 0.012 * cos(5.78 * t),
      drummer.z - 0.319 * cos(drummer.a),
    )
    world.drum.rotation.set(0.039, drummer.a + 0.079, 0.039 * cos(t * 3), 'YXZ')
    const speaking = speakers[world.speaking.split(' · ')[0]]
    all.akbar.loop = world.speaking === 'In the circle' ? 'wave' : 'stand'
    const haul = all.hauler,
      cart = world.cart
    haul.x = cart.position.x - Math.sin(cart.rotation.y) * 2.59
    haul.z = cart.position.z - Math.cos(cart.rotation.y) * 2.59
    haul.a = cart.rotation.y
    haul.loop = world.tie && world.haul < 1 ? 'stroll' : 'stand'
    for (const group of groups) for (const mesh of group) mesh.count = 0
    shade.count = 0
    for (const p of actors) {
      body.position.set(p.x, p.y, p.z)
      body.rotation.y = p.a
      body.scale.setScalar(p.scale)
      const d = body.position.distanceTo(camera.position)
      if (
        d > 78 ||
        (d < 3 && (p.x - camera.position.x) ** 2 + (p.z - camera.position.z) ** 2 < 0.31 ** 2)
      )
        continue
      sphere.center.set(p.x, 0.84, p.z)
      const show = frustum.intersectsSphere(sphere)
      const mesh = groups[p.k][!show ? 2 : d < 9 ? 0 : d < 26 ? 1 : 2],
        track = mesh.geometry.attributes.track
      const clip = clips[p.loop],
        frame = clip.first + Math.floor((t * clip.rate + p.seed * 51) % clip.count)
      track.setXYZW(
        mesh.count,
        frame,
        p.seed,
        p.k === 7 ? 2 : tailors[p.k][0] === 'court' ? 1 : 0,
        p.name === speaking || (p === voice && world.singing) ? 1 : p.name && speaking ? -1 : 0,
      )
      body.updateMatrix()
      mesh.setMatrixAt(mesh.count++, body.matrix)
      if (p === voice && world.taper?.visible) {
        jointAt(frame, bone.handR, world.taper.position).applyMatrix4(body.matrix)
        world.taper.position.y -= 0.055
      }
      if (p.z < 51) {
        body.matrix.elements[13] = Math.max(Math.abs(p.x), Math.abs(p.z)) < 4.5 ? 0.039 : 0.021
        shade.setMatrixAt(shade.count++, body.matrix)
      }
    }
    shade.instanceMatrix.needsUpdate = true
    for (const group of groups)
      for (const mesh of group) {
        mesh.visible = !!mesh.count
        if (mesh.visible) {
          mesh.instanceMatrix.needsUpdate = true
          mesh.geometry.attributes.track.needsUpdate = true
        }
      }
  }
  return animate
}
