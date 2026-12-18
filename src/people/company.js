import { upload } from '../instances.js'
import { attend, turnHead } from './attention.js'
import * as T from 'three'
import { v, dice, PI, TAU, sin, cos, clamp } from '../geometry.js'
import { actorMaterial, costume, tailors } from './cast.js'
import wardrobe from './wardrobe.bin'
import { addTrade, trade } from './trade.js'
import { shadow, pose, clips, jointAt, bone } from './rig.js'
import { expressions, expressive, eyeContact } from './expression.js'

const fract = (x) => x - Math.floor(x)
export function company(scene, m, world, time) {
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
      if (!(s < 0 && i === 2))
        add(
          (s < 0 ? [6, 5, 2, 0] : [1, 4, 9, 10])[i],
          s * 5.08,
          z - 0.22,
          (s * PI) / 2,
          s < 0 ? 'explain' : 'gesture',
          i === 0 ? (s < 0 ? 'pearls' : 'saffron') : '',
        )
      if (!(s < 0 && i === 1)) add([2, 1, 4, s < 0 ? 9 : 10][i], s * 2.44, z + 0.63, -s * 1.23, 'stand')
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
    [-13.71, 24.58, 3],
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
  function walk(x, z, dx, dz, count, cargo = 0) {
    for (let i = 0; i < count; i++) {
      const wardrobe = [3, 1, 2, 5, 4, 9, 0, 10, 11][Math.floor(r() * 9)]
      const p = add(
        x === -1.36 ? [2, 5, 9, 11][i] : x === 0.42 ? [1, 10, 3, 4][i] : wardrobe,
        x,
        z,
        0,
        i % 2 ? 'walk' : 'stroll',
      )
      if (cargo && i % 3 !== 1) p.cargo = cargo
      if (x === 0.42 && i % 2 === 0) p.cargo = 1
      if (x === -1.36 && i % 2) p.cargo = 2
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
  const patrons = addTrade({ world, add, walk, gathering })
  // Either end of the mixing bowl, turned slightly towards each other.
  add(2, -9.48, 21.315, -2.27, 'explain', 'gauri')
  add(4, -9.48, 22.645, -0.89, 'gesture', 'hasan')
  // The residential court. Keep the centre and the western platform quiet.
  for (const [x, z, a, k] of [
    [-53.3, 24.1, -2.1, 9],
    [-52.1, 24.6, 1.3, 2],
    [-46.6, 33, 0.78, 9],
    [-47.6, 32.28, -2.29, 10],
    [-53.91, 32.93, -1.58, 2],
    [-52.7, 32.83, 1.52, 9],
    [-56.3, 30.46, 0.91, 2],
    [-39.22, 24.7, -1.7, 5],
  ])
    add(k, x, z, a, k === 9 ? 'gesture' : 'stand')
  walk(-55, 22.34, 10, 0, 2)
  walk(-45, 34.46, -10, 0, 2)
  const carriers = trade(scene, m, actors)
  world.population = actors.length
  world.walkers = walks.length
  const speakers = {
    Yusuf: 'voice',
    Karim: 'printer',
    Boatman: 'boatman',
    Reva: 'dyer',
    Zohra: 'colourist',
    'Money changer': 'cashier',
    'Pearl stringer': 'pearls',
    'Spice seller': 'saffron',
    Gauri: 'gauri',
    Hasan: 'hasan',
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
    blend: turnHead,
    declare:
      'attribute vec4 track, attention; uniform float chronos; varying float finery; varying float dye;\n',
    slot: 'float rigSlot=track.x; float rigPhi=track.y; finery=track.z; dye=track.y;',
    before: '',
  }
  const uniforms = (s) => {
    s.uniforms.chronos = time
    s.uniforms.reunion = { value: 0 }
  }
  const depth = shadow('citizens', control, null, uniforms)
  const materials = [true, false].map((near) => {
    const mat = actorMaterial(m)
    mat.roughness = 0.81
    const skin = mat.onBeforeCompile
    mat.onBeforeCompile = (s) => {
      uniforms(s)
      skin(s)
      pose(s, near ? expressive(control) : control)
      if (near) eyeContact(s)
    }
    mat.customProgramCacheKey = () => (near ? 'portrait-near' : 'portrait-far')
    return m.bounced(mat)
  })
  // Reduced meshes keep the full model's UVs, skin weights and split normals.
  const packed = new DataView(wardrobe.buffer, wardrobe.byteOffset, wardrobe.length)
  let offset = 0
  const read = () => {
    offset += 4
    return packed.getUint32(offset - 4, true)
  }
  const groups = outfits.map((list, k) => {
    const first = costume(k),
      n = read()
    if (n !== first.attributes.position.count || read() !== first.index.count)
      throw Error('Rebuild wardrobe with node tools/wardrobe.mjs')
    const levels = [first]
    const color = first.attributes.color
    for (let i = 0; i < n; i++) {
      const ao = wardrobe[offset + i] / 255
      color.setXYZ(i, color.getX(i) * ao, color.getY(i) * ao, color.getZ(i) * ao)
    }
    offset += (n + 3) & ~3
    for (let level = 0; level < 2; level++) {
      const g = new T.BufferGeometry()
      g.attributes = { ...first.attributes }
      const length = read()
      g.setIndex(
        new T.BufferAttribute(
          new Uint16Array(wardrobe.buffer, wardrobe.byteOffset + offset, length),
          1,
        ),
      )
      offset += length * 2
      levels.push(g)
    }
    expressions(first)
    return levels.map((g, i) => {
      for (const name of ['track', 'attention']) {
        const stream =
          name === 'attention'
            ? new T.InstancedBufferAttribute(new Int16Array(4 * list.length), 4, true)
            : new T.InstancedBufferAttribute(new Float32Array(4 * list.length), 4)
        g.setAttribute(name, stream.setUsage(T.DynamicDrawUsage))
      }
      const mesh = new T.InstancedMesh(g, materials[i ? 1 : 0], list.length)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.castShadow = mesh.receiveShadow = true
      mesh.customDepthMaterial = depth
      if (i < 2) {
        // Maximum keeps the visible outfit, fingers and headgear in the
        // shadow and water passes. Lighter presets use silhouette proxies.
        const main = g.index,
          silhouette = levels[2].index
        const reflection = levels[i + 1].index
        mesh.onBeforeShadow = () => {
          if (!world.maximum) g.index = silhouette
        }
        mesh.onAfterShadow = () => {
          g.index = main
        }
        mesh.onBeforeRender = (renderer, scene, camera) => {
          if (!world.maximum && camera.userData.mirror) g.index = reflection
        }
        mesh.onAfterRender = () => {
          g.index = main
        }
      } else {
        // Actors just outside the main eye still cast shadows and reflect
        // in water. Only draw the visible prefix for the main colour pass.
        let full
        mesh.onBeforeRender = (r, s, camera) => {
          full = mesh.count
          if (!camera.userData.mirror) mesh.count -= mesh.hiddenCount
        }
        mesh.onAfterRender = () => {
          mesh.count = full
        }
      }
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
    actors.length * 3,
  )
  const heel = v(), toe = v(), contactPatch = new T.Object3D()
  const soles = [[bone.footL, bone.toesL], [bone.footR, bone.toesR]]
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
    patrons(t)
    carriers.clear()
    for (const { p, x, z, dx, dz, offset, len } of walks) {
      const c = clips[p.loop]
      const s = (offset * 2 + (t * (c.stride / c.seconds) * p.scale) / len) % 2
      p.x = x + dx * (1 - Math.abs(s - 1))
      p.z = z + dz * (1 - Math.abs(s - 1))
      const turn = Math.min(0.12, 0.34 / len)
      const reverse = clamp((s - 1) / turn + 0.5) * clamp((2 - s) / turn + 0.5) + clamp(0.5 - s / turn)
      p.a = Math.atan2(-dx, -dz) + PI * reverse + 0.058 * cos(0.91 * t + p.seed)
      if (c.stride) {
        const lane = Math.min(0.172, len * 0.004) * sin(0.59 * t + p.seed)
        p.x += (lane * dz) / len
        p.z -= (lane * dx) / len
      }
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
          const distance =
            obstacle === world.cart.position ? 1.48 : obstacle === world.player ? 1.07 : 0.78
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
    voice.y = voice.z > 51 ? 0.142 + world.boats[1].position.y : 0
    const boat = world.boats[0]
    Object.assign(
      all.boatman,
      world.journey === 1
        ? { x: -1.81, y: 0, z: 49.95, a: 1.25, loop: 'gesture' }
        : {
            x: boat.position.x + 0.09,
            y: boat.position.y + 0.19,
            z: boat.position.z + 2.8,
            a: 0,
            loop: 'stand',
          },
    )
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
    for (const group of groups) for (const mesh of group) mesh.count = mesh.hiddenCount = 0
    shade.count = 0
    const focal = Math.tan((camera.fov * PI) / 360) * 1.56
    let present = 0
    for (const p of actors) {
      if (
        p.absent ||
        (world.match && Math.abs(p.x) < 5.32 && Math.abs(p.z + 21.3) < 5) ||
        (world.job && Math.hypot(p.x - camera.position.x, p.z - camera.position.z) < 1.11)
      )
        continue
      if (p.launch) {
        const boat = world.boats[p.launch],
          d = p.bow ? -2.04 : 1.36
        p.x = boat.position.x + sin(boat.rotation.y) * d
        p.z = boat.position.z + cos(boat.rotation.y) * d
        p.y = boat.position.y + (p.bow ? 0.146 : 0.134)
        p.a = boat.rotation.y + (p.bow ? PI : 0)
      }
      present++
      // Cull the crowd behind the two solid gate piers when looking up the lane.
      // Keep figures near either edge so that arms and loads can enter the opening.
      const eye = camera.position
      // At street level the offset passage screens the two crowds from one another.
      if (eye.y < 4) {
        const inside = p.x < -38 && p.z > 17 && p.z < 39
        if (eye.x < -42.2 && eye.z > 17 && eye.z < 39 && !inside) continue
        if (eye.x > -37.1 && inside) continue
      }
      if (eye.z > 31 && eye.y < 2.9 && p.z < 25 && p.y < 4.8) {
        const part = (eye.z - 27.6) / (eye.z - p.z)
        const x = Math.abs(eye.x + (p.x - eye.x) * part)
        const margin = 0.22 + part * 0.77
        if (x > 2.74 + margin && x < 6.86 - margin) continue
      }
      body.position.set(p.x, p.y, p.z)
      const d = body.position.distanceTo(camera.position)
      if (
        d > 78 ||
        (d < 3 && (p.x - camera.position.x) ** 2 + (p.z - camera.position.z) ** 2 < 0.52 ** 2)
      )
        continue
      sphere.center.set(p.x, p.y + 0.84, p.z)
      const show = frustum.intersectsSphere(sphere)
      if (!show && d > 14 && (camera.position.z > 29 || p.z > 22 || Math.abs(p.x) > 25)) continue
      if (
        eye.z > 31 &&
        eye.z < 51 &&
        eye.y < 3 &&
        Math.abs(eye.x) < 13.5 &&
        Math.abs(p.x) > 15 &&
        p.z > 29 &&
        p.z < 48
      )
        continue
      body.rotation.y =
        p.a + (p.loop === 'walk' || p.loop === 'stroll' ? 0 : 0.085 * cos(t * 0.67 + p.seed))
      const width = p.scale * (0.942 + 0.13 * fract(p.seed))
      body.scale.set(width, p.scale, width)
      // Keep expressive faces further down the lane at full resolution.
      const visualDistance = (d * focal) / (p.scale * (world.maximum ? 1.75 : 1))
      const mesh = groups[p.k][!show ? 2 : visualDistance < 7.3 ? 0 : visualDistance < 22 ? 1 : 2],
        track = mesh.geometry.attributes.track
      const clip = clips[p.loop],
        frame = clip.first + Math.floor((t * clip.rate + p.seed * 51) % clip.count)
      const slot = show ? mesh.count++ : track.count - ++mesh.hiddenCount
      const talking = p.name === speaking || (p === voice && world.singing)
      const attention = mesh.geometry.attributes.attention
      if (d < 5 && !world.job && !world.match && !world.weigh && !world.preview)
        attend(p, body.rotation.y, world.player, t, talking, attention, slot)
      else attention.setXYZW(slot, 0, 0, 0, 0)
      track.setXYZW(
        slot,
        frame,
        p.seed,
        p.k === 7
          ? 2
          : tailors[p.k][0] === 'court'
            ? 1
            : !p.name && fract(p.seed * 1.72) > 0.49
              ? 0.61
              : 0,
        talking ? 1 : p.name && speaking ? -1 : 0,
      )
      body.updateMatrix()
      mesh.setMatrixAt(slot, body.matrix)
      if (p.cargo && d < 47) carriers.carry(p, frame, body.matrix)
      if (p === voice && world.taper?.visible) {
        jointAt(frame, bone.handR, world.taper.position).applyMatrix4(body.matrix)
        world.taper.position.y -= 0.055
      }
      if (p.z < 51 && !p.y) {
        body.matrix.elements[13] = Math.max(Math.abs(p.x), Math.abs(p.z)) < 4.5 ? 0.039 : 0.021
        shade.setMatrixAt(shade.count++, body.matrix)
        // Place smaller occlusion patches under the animated soles. The
        // ankle-to-toe axis follows each foot independently through a turn.
        if (show && d < 17 && p.loop !== 'sit') {
          for (const [foot, toes] of soles) {
            jointAt(frame, foot, heel).applyMatrix4(body.matrix)
            jointAt(frame, toes, toe).applyMatrix4(body.matrix)
            const weight = 1 - clamp((Math.min(heel.y - .088, toe.y - .035) - .012) / .115, 0, 1)
            if (weight < .05) continue
            contactPatch.position.lerpVectors(heel, toe, .46)
            contactPatch.position.y = body.matrix.elements[13] + .001
            contactPatch.rotation.y = Math.atan2(toe.x - heel.x, toe.z - heel.z)
            contactPatch.scale.set(.207 * width * weight, 1, .48 * width * weight)
            contactPatch.updateMatrix()
            shade.setMatrixAt(shade.count++, contactPatch.matrix)
          }
        }
      }
    }
    carriers.commit()
    world.present = present
    upload(shade.instanceMatrix, shade.count)
    for (const group of groups)
      for (const mesh of group) {
        if (mesh.hiddenCount) {
          const poses = mesh.geometry.attributes.track
          const tail = poses.count - mesh.hiddenCount
          mesh.instanceMatrix.array.copyWithin(mesh.count * 16, tail * 16)
          poses.array.copyWithin(mesh.count * 4, tail * 4)
          mesh.geometry.attributes.attention.array.copyWithin(mesh.count * 4, tail * 4)
          mesh.count += mesh.hiddenCount
        }
        mesh.visible = !!mesh.count
        if (mesh.visible) {
          upload(mesh.instanceMatrix, mesh.count)
          upload(mesh.geometry.attributes.track, mesh.count)
          upload(mesh.geometry.attributes.attention, mesh.count)
        }
      }
  }
  return animate
}
