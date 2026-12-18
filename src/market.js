import { valance, wares } from './trades.js'
import { workshop } from './workshop.js'
import { waterfront } from './lake.js'
import { flowers } from './flowers.js'
import { evening } from './evening.js'
import { balance } from './balance.js'
import * as T from 'three'
import { v, at, PI, TAU, col, sin, cos, dice, grid, clamp } from './geometry.js'

export function market({
  batch,
  items,
  shade,
  clocks,
  block,
  prop,
  panel,
  scene,
  start,
  mat,
  rug,
  world,
  movers,
}) {
  const b = batch(),
    wood = 0xc0905b,
    brass = 0xe8ab4d,
    red = 0xba3824,
    r = dice(2001)
  const dyes = [0xcb4c2d, 0xf2b33d, 0xffe6b1, 0x468290, 0x373963, 0xa12a24, 0xe58437, 0x306353]
  // Use one clock for all awnings, including their reflections and shadows.
  // Pin each perimeter to the frame and differentiate the displacement so
  // grazing light follows the same folds as the visible silhouette.
  const wind = { value: 0 }
  function flutter(shader) {
    shader.uniforms.clothTime = wind
    shader.vertexShader =
      'uniform float clothTime;\nattribute vec3 tension;\n' +
      shader.vertexShader
        .replace(
          'void main() {',
          `void main() {
          vec2 coord=(modelMatrix*vec4(position,1.)).xz;
          float gust=.053+.026*sin(clothTime*1.32-modelMatrix[3].z*.53);
          float a=dot(coord,vec2(2.7,1.1))+clothTime*2.8;
          float b=dot(coord,vec2(-.6,3.3))-clothTime*4.;
          float lift=gust*sin(a)+.024*sin(b);
          vec2 slope=tension.yz*lift+tension.x*(gust*cos(a)*vec2(2.7,1.1)+.024*cos(b)*vec2(-.6,3.3));`,
        )
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
          objectNormal.xz-=objectNormal.y*slope;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          transformed.y+=tension.x*lift;`,
        )
  }
  const clothDepth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide })
  clothDepth.onBeforeCompile = flutter
  function tent(parent, x, y, z, w, d, dy, c, print, adjust = false) {
    const tension = new T.BufferAttribute(new Float32Array(37 * 35 * 3), 3)
    const g = grid(36, 34, (u, t, i, j) => {
      const a = PI * u,
        b = PI * t
      tension.setXYZ(
        j * 37 + i,
        sin(a) * sin(b),
        (PI / w) * cos(a) * sin(b),
        (PI / d) * sin(a) * cos(b),
      )
      const fall =
        -0.31 * sin(PI * u) -
        0.16 * sin(PI * t) +
        0.037 * sin(u * 41 + t) -
        0.017 * cos(t * 38 + u * 23)
      return [(u - 0.5) * w, fall + dy * t, (t - 0.5) * d, undefined, u * (print ? 4 : 2), t * 2]
    })
    g.setAttribute('tension', tension)
    const cloth = print ? mat[adjust ? 'palmette' : z > 38 ? 'madder' : 'indigo'] : mat.linen
    const material = cloth.clone()
    material.vertexColors = false
    material.color.set(c)
    material.side = T.DoubleSide
    material.shadowSide = T.DoubleSide
    // Three does not clone onBeforeCompile. Keep the original yarn scale,
    // hardware shadow sampler and ground bounce when adding the wind.
    material.customProgramCacheKey = () => cloth.customProgramCacheKey() + '-awning'
    material.onBeforeCompile = (shader, renderer) => {
      cloth.onBeforeCompile.call(material, shader, renderer)
      flutter(shader)
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        // Backlit cotton transmits a portion of the sun through its dye.
        // Fade the fine flat-felled seam with its projected footprint.
        float panel=vMapUv.x*2.;
        float seamWidth=max(.002,fwidth(panel));
        float seam=(1.-smoothstep(.004,.018+seamWidth,abs(fract(panel+.5)-.5)))*.022/(.022+seamWidth);
        #if NUM_DIR_LIGHTS > 0
          float back=max(0.,-dot(normal,directionalLights[0].direction));
          outgoingLight+=diffuseColor.rgb*directionalLights[0].color*(.055*back);
        #endif
        outgoingLight*=1.-.25*seam;
        #include <opaque_fragment>`,
      )
    }
    g.computeBoundingSphere()
    g.boundingSphere.radius += 0.104
    const obj = new T.Mesh(g, material)
    obj.customDepthMaterial = clothDepth
    obj.position.set(x, y, z)
    obj.castShadow = obj.receiveShadow = true
    parent.add(obj)
    return obj
  }
  for (let side of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const x = side * 5.24,
        z = 32.55 + 4.75 * i,
        w = 4.12
      shade(x, z, 4.1, w, 0.39, 1)
      for (let e of [-1, 1])
        for (let j of [-1, 1]) {
          b.wood.cyl(x + 1.86 * e, 1.62, z + j * w * 0.48, 0.057, 0.042, 3.29 + j * 0.145, wood, 9)
          b.gold.egg(x + 1.86 * e, 3.31 + j * 0.064, z + j * w * 0.48, 0.075, 0.142, 0.075, brass)
          block(x + 1.86 * e, z + j * w * 0.48, 0.11, 0.11)
        }
      tent(
        scene,
        x,
        2.96,
        z,
        3.94,
        w,
        0.17,
        (i + (side > 0 ? 1 : 0)) % 3 === 0 ? 0xfff3df : dyes[(3 + i * 3 + side) % 8],
        (i + (side > 0 ? 1 : 0)) % 3 === 0,
      )
      b.wood.box(x, 3.03, z - w * 0.5, 3.88, 0.086, 0.08, wood)
      // Cord, fluted valance, individual tassels.
      for (let k = 0; k <= 20; k++) {
        let p = x + (k / 20 - 0.5) * 3.88,
          Y = 2.95 - 0.29 * sin((k / 20) * PI)
        b.linen.egg(p, Y - 0.02, z - w * 0.5, 0.117, 0.14, 0.025, dyes[(k % 2 ? 2 : 3 + i) % 8])
        b.gold.egg(p, Y - 0.17, z - w * 0.5, 0.024, 0.052, 0.024, brass)
      }
      valance(b, x, z, side, i)
      const front = x - side * 1.36
      b.wood.box(front, 0.709, z, 1.23, 0.125, 3.63, wood)
      b.linen.box(front, 0.784, z, 1.256, 0.025, 3.66, dyes[i + 1])
      for (let d of [-1, 1])
        for (let j of [-1, 1])
          b.wood.box(front + d * 0.46, 0.34, z + j * 1.57, 0.109, 0.67, 0.109, wood)
      const fabricKey = ['madder', 'indigo', 'palmette', 'birds'][(i + (side > 0 ? 1 : 0)) % 4]
      const facing = side > 0 ? 1 : -1,
        X = front - side * 0.642
      b[fabricKey].face(
        v(X, 0.18, z - facing * 1.835),
        v(X, 0.18, z + facing * 1.835),
        v(X, 0.799, z + facing * 1.835),
        v(X, 0.799, z - facing * 1.835),
        0xfff7dd,
        [0, 0, 3, 0, 3, 0.52, 0, 0.52],
      )
      b.vine.face(
        v(X - side * 0.004, 0.185, z - facing * 1.835),
        v(X - side * 0.004, 0.185, z + facing * 1.835),
        v(X - side * 0.004, 0.297, z + facing * 1.835),
        v(X - side * 0.004, 0.297, z - facing * 1.835),
        0xfff7dd,
        [0, 0, 4, 0, 4, 1, 0, 1],
      )
      block(front, z, 1.28, 3.68)
      if (i === 0) {
        wares(b, front, z, side, i)
        panel(x + 1.48 * side, 1.91, z, 3.47, 2.28, side > 0 ? 'madder' : 'birds', (-side * PI) / 2)
      } else if ((i + side + 1) % 2 === 0) {
        for (let j = 0; j < 4; j++) {
          const k = z + j * 0.82 - 1.21
          prop(j === 1 ? 'wicker' : 'bowl', front, 0.797, k, 0.69)
          for (let l = 0; l < 39; l++) {
            let a = l * 2.4,
              R = 0.29 * Math.sqrt(l / 39)
            const s = 0.058 + r() * 0.016
            b.plain.egg(
              front + sin(a) * R,
              0.949 + 0.124 * (1 - R / 0.29) + r() * 0.044,
              k + cos(a) * R,
              s,
              s * 0.9,
              s,
              col([0x9ca530, 0xaf3228, 0xf19929, 0x7c3b26][j], 0.72 + r() * 0.45),
              null,
              7,
            )
          }
          prop('fruit', front - side * 0.23, 0.797, k - 0.32, 0.132)
        }
        prop('brass', x, 0.014, z, 0.57)
      } else {
        for (let j = 0; j < 4; j++) {
          if (side < 0 && i === 1) continue
          for (let l = 0; l < 3 + (j % 2); l++) {
            // Each folded length has a rounded return, three exposed folds,
            // a printed selvedge, and slight displacement from the stack.
            const dye = dyes[(i + j * 2 + l) % 8],
              h = 0.874 + l * 0.152,
              Z = z + j * 0.83 - 1.28
            const turn = r() * 0.096 - 0.048
            for (const key of ['linen', 'print', 'gold', 'birds', 'indigo', 'madder'])
              b[key].frame(front, h, Z, turn)
            for (let k = -1; k <= 1; k++) {
              const x = 0.014 * cos(k * 2 + j + l),
                y = 0.048 * k,
                W = 0.724 + 0.024 * sin(3 * j + k + 2 * i)
              b.linen.box(x, y, 0, 0.991, 0.048, W, col(dye, 1 + 0.12 * k))
              for (const s of [-1, 1])
                b.linen.cyl(0.494 * s + x, y, 0, 0.023, 0.023, W, col(dye, 1 + 0.12 * k), 10, [
                  PI / 2,
                  0,
                  0,
                ])
            }
            const fold = grid(16, 16, (u, t) => {
              const a = u * PI
              return [
                -side * (0.46 + 0.107 * sin(a) + 0.005 * cos(t * 8 + l)),
                0.075 * cos(a),
                0.73 * (t - 0.5),
                undefined,
                t * 2.2,
                u * 0.59,
              ]
            })
            const fabric = ['indigo', 'linen', 'birds', 'linen', 'madder', 'print'][(i + j * 3 + l) % 6]
            b[fabric].add(fold, 0, 0, 0, 1, 1, 1, fabric !== 'linen' ? 0xfffbdb : dye, null, false)
            for (const end of [-1, 1]) {
              const dz = end * 0.312
              for (const band of [0, 0.025]) {
                const stitch = grid(14, 1, (u, t) => [
                  -side * (0.462 + 0.108 * sin(u * PI) + 0.005 * cos((dz / 0.73 + 0.5) * 8 + l)),
                  0.077 * cos(u * PI),
                  dz - end * band + t * (band ? 0.006 : 0.013),
                ])
                b.linen.add(stitch, 0, 0, 0, 1, 1, 1, 0xfad889)
                b.linen.box(0, 0.075, dz - end * band, 0.952, 0.003, band ? 0.006 : 0.015, 0xe9b657)
              }
            }
            for (const key of ['linen', 'print', 'gold', 'birds', 'indigo', 'madder']) b[key].frame()
          }
        }
        panel(x + 1.5 * side, 1.72, z, 2.69, 2.33, i === 1 ? 'birds' : 'carpet', (-side * PI) / 2)
        for (let j = 0; j < 7; j++) {
          b.linen.cyl(x + 0.81 * side, 1.124, z - 1.28 + 0.36 * j, 0.176, 0.176, 2.27, dyes[j], 14, [
            0.13 * cos(j),
            0,
            0.074 * sin(j),
          ])
        }
        block(x + side, z, 0.61, 2.89)
      }
      // Tie-dyed skeins are suspended between front poles. Their short ends fray below the ties.
      if (i === 3 || (i === 1 && side === 1)) {
        const X = front - side * 0.57
        b.wood.beam(v(X, 2.46, z - 1.93), v(X, 2.46, z + 1.93), 0.029, wood)
        for (let j = 0; j < 6; j++) {
          const Z = z + 0.64 + j * 0.215,
            hue = dyes[(j + 2 * i) % 8],
            height = 0.31 + 0.14 * sin(5 * j)
          for (let p = 0; p < 5; p++) {
            const reach = height + 0.012 * p
            const g = new T.TorusGeometry(1, 0.087, 5, 22)
            b.linen.add(
              g,
              X + 0.019 * sin(p),
              2.465 - reach,
              Z + 0.019 * cos(p),
              0.057 + 0.001 * p,
              reach,
              0.064,
              col(hue, 1 + 0.13 * p),
              [0, PI * 0.5 + 0.1 * p, 0],
              false,
            )
          }
          b.gold.cyl(X, 2.44 - height * 0.48, Z, 0.067, 0.068, 0.022, brass, 12)
        }
      }
      prop('wicker', x, 0.016, z + 1.33, 0.63)
      prop('brass', front, 0.01, z + 1.25, 0.43)
    }
  const canopy = tent(scene, 0, 3.72, 37, 6.88, 3.67, 0, 0xffecce, true, true)
  for (const s of [-1, 1])
    for (const d of [-1, 1]) {
      b.wood.cyl(3.25 * s, 1.97, 37 + 1.79 * d, 0.049, 0.049, 3.96, wood)
      b.gold.egg(3.25 * s, 3.99, 37 + 1.79 * d, 0.083, 0.173, 0.083, brass)
      b.wood.beam(v(3.25 * s, 3.48, 37 + 1.79 * d), v(2.64 * s, 3.86, 37 + 1.81 * d), 0.031, wood)
    }
  let offset = 0
  clocks.push((t, dt) => {
    offset += ((world.tie === 2 ? -1.22 : world.tie === 1 ? 0.23 : 0) - offset) * Math.min(1, 2.1 * dt)
    wind.value = t
    canopy.position.y = 3.72 + offset
  })
  // A pair of arms is long enough for a porter to pull the load.
  const cart = at(scene, 1.73, 0, 46.25),
    C = start(cart)
  C.wood.box(0, 0.685, 0, 1.28, 0.16, 2.39, wood)
  const wheels = []
  for (const d of [-1, 1]) {
    C.wood.box(0.593 * d, 0.95, 0, 0.105, 0.36, 2.34, wood)
    C.wood.box(0.48 * d, 0.736, -1.79, 0.084, 0.104, 2.36, wood)
    const wheel = at(cart, 0.757 * d, 0.61, 0),
      W = start(wheel)
    W.wood.add(new T.TorusGeometry(0.563, 0.061, 7, 32), 0, 0, 0, 1, 1, 1, wood, [0, PI / 2, 0])
    for (let j = 0; j < 6; j++) W.wood.box(0, 0, 0, 0.069, 1.097, 0.045, wood, [(j * PI) / 6, 0, 0])
    W.gold.cyl(0, 0, 0, 0.117, 0.117, 0.36, brass, 12, [0, 0, PI / 2])
    wheels.push(wheel)
  }
  // Tightly rolled cloth, exposed spiral ends, wooden stays and rope under tension.
  const bolt = [
    [0, 3],
    [1, 3],
    [2, 3],
    [3, 2],
    [4, 1],
  ]
  const binding = 0xf0cc86
  for (const [row, count] of bolt) {
    for (let j = 0; j < count; j++) {
      const y = 0.966 + row * 0.372,
        x = (j - (count - 1) * 0.5) * 0.359
      const D = 1.871 + 0.126 * sin(j + row * 1.7),
        hue = dyes[(2 * row + 5 * j + 1) % 8]
      const wrap = (row + j) % 4 === 1
      C[wrap ? 'print' : 'linen'].cyl(x, y, 0, 0.187, 0.187, D, wrap ? 0xfff0bb : hue, 22, [
        PI / 2,
        0,
        0,
      ])
      for (const s of [-1, 1]) {
        for (const off of [0, 0.048, 0.067])
          C.linen.cyl(
            x,
            y,
            s * (D * 0.5 - 0.052 - off),
            0.189,
            0.189,
            off ? 0.009 : 0.025,
            binding,
            22,
            [PI / 2, 0, 0],
          )
        const z = s * D * 0.5
        for (let n = 0; n < 6; n++)
          C.linen.cyl(
            x,
            y,
            z + s * (n * 0.0011 + 0.001),
            0.186 - 0.026 * n,
            0.186 - 0.026 * n,
            0.002,
            col(hue, n % 2 ? 0.56 : 1.16),
            18,
            [PI / 2, 0, 0],
          )
        C.wood.cyl(x, y, z + s * 0.01, 0.036, 0.036, 0.02, wood, 12, [PI / 2, 0, 0])
        C.plain.cyl(x, y, z + s * 0.021, 0.025, 0.025, 0.004, 0x341804, 10, [PI / 2, 0, 0])
      }
    }
  }
  for (const d of [-1, 1])
    for (const s of [-1, 1]) {
      const x = s * 0.602,
        z = d * 0.805
      C.wood.cyl(x, 1.395, z, 0.041, 0.038, 1.42, wood, 10)
      C.gold.cyl(x, 2.091, z, 0.046, 0.044, 0.072, brass, 12)
      for (let j = 0; j < 9; j++) C.linen.cyl(x, 1.817 + 0.023 * j, z, 0.056, 0.056, 0.021, binding, 10)
      for (let m = -1; m <= 1; m++) {
        const k = 0.482 * d + m * 0.027
        C.linen.beam(v(0.61 * s, 0.71, k), v(0.546 * s, 1.785, k), 0.013, binding)
        C.linen.beam(v(0.546 * s, 1.785, k), v(0.127 * s, 2.614, k), 0.013, binding)
        C.linen.beam(v(0.127 * s, 2.614, k), v(0, 2.673, k), 0.013, binding)
      }
    }
  for (const s of [-1, 1]) {
    C.wood.box(0.649 * s, 1.364, 0, 0.064, 0.133, 2.21, 0xd59d5f)
    for (let j = -4; j <= 4; j++) C.gold.egg(0.689 * s, 1.364, 0.223 * j, 0.013, 0.021, 0.021, brass)
    const g = grid(32, 16, (u, t) => {
      const fall = 0.26 * sin(PI * u)
      return [
        s * (0.699 + 0.034 * sin(u * 42 + t * 0.6)),
        1.389 - fall - 0.352 * t + 0.012 * cos(u * 38 + t * 5),
        1.77 * (u - 0.5),
        undefined,
        u * 2,
        t,
      ]
    })
    C.print.add(g, 0, 0, 0, 1, 1, 1, 0xffdaa9, null, false)
  }
  world.cart = cart
  // A low awning sends the load out around the waterside of the stalls.
  const detour = new T.CatmullRomCurve3(
    [
      [1.73, 46.25],
      [1.74, 48.25],
      [3.11, 49.95],
      [7.68, 49.95],
      [9.07, 48.64],
      [9.21, 44.1],
      [9.21, 37.75],
    ].map(([x, z]) => v(x, 0, z)),
  )
  const highRoad = new T.LineCurve3(v(1.73, 0, 46.25), v(1.73, 0, 23.25))
  let applied = -1
  clocks.push((t, dt) => {
    if (!world.tie || applied === 1) return
    const route = world.tie === 1 ? highRoad : detour
    const p = (world.haul = Math.min(1, world.haul + (dt * 0.99) / route.getLength()))
    applied = p
    const path = route.getPointAt(p),
      dir = route.getTangentAt(p)
    cart.rotation.y = Math.atan2(-dir.x, -dir.z)
    cart.position.set(path.x, p >= 1 ? 0 : 0.012 * Math.abs(sin(t * 6)), path.z)
    for (const obj of wheels) obj.rotation.x = (-p * route.getLength()) / 0.61
  })
  // Weighing silver by the waterside.
  balance({ scene, b: start(), start, block, clocks, world, wood, brass, r })
  world.linen = mat.linen.map
  world.thread = mat.linen.normalMap
  workshop({ b: start(), scene, start, block, clocks, world, prop })
  waterfront({ scene, b: start(), start, prop, world, clocks, block, shade, tent })
  // Twelve white tapers and moving pools of candle light.
  const flame = document.createElement('canvas')
  flame.width = flame.height = 96
  const f = flame.getContext('2d'),
    grad = f.createRadialGradient(48, 48, 0, 48, 48, 48)
  for (const [t, c] of [
    [0, '#ffffde'],
    [0.082, '#fff7a9'],
    [0.145, '#ffb636bf'],
    [0.36, '#ff801d54'],
    [1, '#ff661100'],
  ])
    grad.addColorStop(t, c)
  f.fillStyle = grad
  f.fillRect(0, 0, 96, 96)
  const spriteMap = new T.CanvasTexture(flame)
  evening({ scene, start, clocks, world, spriteMap })
  flowers({ scene, start, clocks, world, block, mat, spriteMap })
  const lights = []
  for (let i = 0; i < 12; i++) {
    let a = (i * TAU) / 12 + PI / 12,
      R = 3.61,
      x = sin(a) * R,
      z = cos(a) * R,
      h = 0.984 + 0.157 * (i % 2),
      c = i % 2 ? brass : 0xe5daca
    const stand = at(scene, x, 0, z)
    const B = start(stand)
    B.gold.cyl(0, 0.144, 0, 0.18, 0.06, 0.222, c, 24)
    B.gold.cyl(0, 0.481, 0, 0.032, 0.023, 0.723, c, 16)
    B.gold.cyl(0, 0.808, 0, 0.042, 0.141, 0.077, c, 20)
    B.plain.cyl(0, (h + 0.83) / 2, 0, 0.039, 0.039, h - 0.83, 0xfff9d6, 18)
    for (let j = 0; j < 4; j++) B.gold.egg(0, 0.27 + j * 0.168, 0, 0.057, 0.054, 0.057, c)
    const g = new T.Sprite(
      new T.SpriteMaterial({
        map: spriteMap,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    )
    g.position.set(0, h + 0.073, 0)
    stand.add(g)
    const wick = new T.Mesh(
      new T.SphereGeometry(0.033, 8, 7),
      new T.MeshBasicMaterial({ color: 0xfff3ae, toneMapped: false }),
    )
    wick.position.copy(g.position)
    wick.scale.y = 2.13
    stand.add(wick)
    lights.push({ g, wick, stand })
  }
  const taper = (world.taper = at(scene, 0, 0, 0)),
    Taper = start(taper)
  Taper.gold.cyl(0, 0.061, 0, 0.022, 0.026, 0.19, brass, 12)
  Taper.gold.cyl(0, 0.164, 0, 0.046, 0.074, 0.022, brass, 14)
  Taper.plain.cyl(0, 0.264, 0, 0.021, 0.019, 0.203, 0xfff4c1, 14)
  const spark = lights[0].g.clone()
  spark.position.set(0, 0.392, 0)
  taper.add(spark)
  const flameTip = lights[0].wick.clone()
  flameTip.position.copy(spark.position)
  flameTip.scale.set(0.64, 1.13, 0.64)
  taper.add(flameTip)
  clocks.push((t) => {
    taper.visible = world.hour > 0.723
    spark.scale.setScalar(0.82 + 0.11 * sin(t * 14.4))
  })
  const glow = new T.PointLight(0xff9435, 0, 12, 1.6)
  glow.position.set(0, 1.66, 0)
  scene.add(glow)
  const lamp = new T.PointLight(0xffa054, 0, 12, 1.7)
  lamp.position.set(-2.4, 2, -33)
  scene.add(lamp)
  const desk = new T.PointLight(0xffa855, 0, 11, 1.75)
  desk.position.set(14, 2.16, 23.5)
  scene.add(desk)
  clocks.push((t) => {
    const hour = world.hour,
      dim = clamp((hour - 0.7) * 7)
    glow.intensity = (18 + 1.02 * cos(t * 5.7)) * dim
    lamp.intensity = 6 + dim * 18
    desk.intensity = 2.21 + dim * 12
    lights.forEach(({ g, wick, stand }, i) => {
      stand.visible = hour > 0.68
      g.visible = wick.visible = hour > 0.719 + i * 0.004
      g.scale.setScalar(1.23 + 0.13 * sin(i + t * 14.3))
      wick.rotation.z = 0.18 * cos(t * 11 + i)
    })
  })
}
