import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { stoneCuts } from '../src/stone.js'

const bytes = await readFile(new URL('../src/stone.wasm', import.meta.url))
const partition = await stoneCuts(bytes)
assert.ok(partition)
assert.equal(await stoneCuts(new Uint8Array()), null)
const camera = new T.PerspectiveCamera(58, 1.7, 0.07, 300)
const sun = new T.OrthographicCamera(-36, 36, 24, -24, 0.1, 240)
const material = new T.MeshBasicMaterial()
const frustum = new T.Frustum()
const stride = (await WebAssembly.instantiate(bytes)).instance.exports.stride()
let examined = 0,
  saved = 0
const rand = T.MathUtils.seededRandom
rand(110)
for (const groups of [49, 76, 228, 301]) {
  // Last block is short and the index type changes at 65536 vertices.
  const length = groups * stride - 123
  const values = new Float32Array(length * 5)
  const ids = length < 65536 ? new Uint16Array(length) : new Uint32Array(length)
  const boxes = []
  for (let i = 0; i < length;) {
    const center = new T.Vector3(rand() * 210 - 105, rand() * 51 - 22, rand() * 212 - 106)
    const box = new T.Box3(),
      v = new T.Vector3()
    boxes.push(box)
    for (let j = 0; j < stride && i < length; j++, i++) {
      v.set(2 * rand(), 2 * rand(), 2 * rand()).add(center)
      v.toArray(values, i * 5 + 1)
      box.expandByPoint(v.fromArray(values, i * 5 + 1))
      ids[i] = i
    }
  }
  const g = new T.BufferGeometry()
  const data = new T.InterleavedBuffer(values, 5)
  g.setAttribute('position', new T.InterleavedBufferAttribute(data, 3, 1))
  g.setIndex(new T.BufferAttribute(ids, 1))
  g.computeBoundingSphere()
  assert.equal(partition(g, { transparent: true }), null)
  const mesh = partition(g, material)
  assert.ok(mesh)
  assert.equal(mesh.geometry.index.array.BYTES_PER_ELEMENT, ids.BYTES_PER_ELEMENT)
  for (let i = 0; i < 95; i++) {
    const shadow = i % 3 === 1,
      eye = shadow ? sun : camera
    eye.position.set(Math.sin(i) * 31, 1 + Math.cos(i) * 3, Math.cos(i) * 27)
    eye.rotation.set(0.2 * Math.sin(i), i * 0.17, 0)
    eye.updateMatrixWorld()
    mesh.rotation.set(0, 0.021 * i, 0.012 * i)
    mesh.position.set(i * 0.2, 2, -3)
    mesh.updateMatrixWorld()
    if (shadow) mesh.onBeforeShadow(null, null, camera, eye, g, material)
    else mesh.onBeforeRender(null, null, eye, g, material)
    const clip = new T.Matrix4()
      .multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse)
      .multiply(mesh.matrixWorld)
    frustum.setFromProjectionMatrix(clip)
    let last = -1
    const drawn = new Set()
    for (let j = 0; j < mesh._multiDrawCount; j++) {
      const start = mesh._multiDrawStarts[j] / ids.BYTES_PER_ELEMENT
      const stop = start + mesh._multiDrawCounts[j]
      assert.ok(start > last && start % stride === 0 && stop <= length && stop > start)
      assert.ok(stop === length || stop % stride === 0)
      for (let k = start; k < stop; k += stride) drawn.add(k / stride)
      last = stop
    }
    for (const [k, box] of boxes.entries()) {
      if (drawn.has(k)) {
        assert.ok(
          frustum.planes.every((p) => {
            const n = p.normal
            return (
              p.distanceToPoint(
                new T.Vector3(
                  n.x < 0 ? box.min.x : box.max.x,
                  n.y < 0 ? box.min.y : box.max.y,
                  n.z < 0 ? box.min.z : box.max.z,
                ),
              ) >= -0.0202
            )
          }),
        )
      } else {
        assert.ok(!frustum.intersectsBox(box), 'a visible span disappeared')
        saved++
      }
      examined++
    }
  }
  // A wholly visible batch exercises the four-span path including the
  // partial last span. It must survive a repeated view and a light pass.
  const full = new T.OrthographicCamera(-500, 500, 500, -500, 0.1, 1000)
  full.position.set(0, 0, 400)
  full.updateMatrixWorld()
  for (let visit = 0; visit < 3; visit++) {
    if (visit === 2) mesh.onBeforeShadow(null, null, camera, sun, g, material)
    mesh.onBeforeRender(null, null, full, g, material)
    assert.equal(mesh._multiDrawCount, 1)
    assert.equal(mesh._multiDrawStarts[0], 0)
    assert.equal(mesh._multiDrawCounts[0], length)
  }
  assert.equal(mesh.geometry, g)
  g.dispose()
}
assert.ok(saved > examined / 3 && saved < examined)
console.log(
  'Stone visibility passed for',
  examined,
  'spans in eye and shadow passes, both index widths.',
)
