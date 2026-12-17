import * as T from 'three'

// Keep the original Mesh path when either optional browser feature is absent.
// The module is embedded, so starting a game requires no extra network hop.
export async function stoneCuts(bytes) {
  // Three's indexed multi-draw contract is version specific. Keep the full
  // geometry path after a library upgrade until the adapter is revalidated.
  if (T.REVISION !== '180') return null
  try {
    const { instance } = await WebAssembly.instantiate(bytes)
    const api = instance.exports
    const memory = api.memory.buffer
    const bounds = new Float32Array(memory, api.bounds(), api.limit() * 6)
    const starts = new Int32Array(memory, api.offsets(), api.limit())
    const counts = new Int32Array(memory, api.lengths(), api.limit())
    const clip = new Float32Array(memory, api.clip(), 24)
    const stride = api.stride(),
      matrix = new T.Matrix4(),
      frustum = new T.Frustum()
    // All vertices have their final local coordinates. Every range in every
    // batch uses the same identity transform, including Three's depth shader.
    const identity = new T.DataTexture(
      new Float32Array(matrix.elements),
      4,
      1,
      T.RGBAFormat,
      T.FloatType,
    )
    const lookup = new T.DataTexture(
      new Uint32Array(api.limit()),
      256,
      api.limit() / 256,
      T.RedIntegerFormat,
      T.UnsignedIntType,
    )
    identity.needsUpdate = lookup.needsUpdate = true
    let next = 0
    return function partition(source, material) {
      const pos = source.attributes.position,
        ids = source.index.array
      const size = Math.ceil(ids.length / stride),
        first = next
      if (
        size < 24 ||
        first + size > api.limit() ||
        material.transparent ||
        !pos.isInterleavedBufferAttribute ||
        material.displacementMap
      )
        return null
      const data = pos.data.array,
        step = pos.data.stride
      // Four boxes per block, one axis at a time. Preserve face order and
      // original vertex attributes including colour, texture seams and normals.
      for (let i = 0; i < size; i++) {
        const k = first * 6 + (i >> 2) * 24 + (i & 3)
        let x0 = Infinity,
          y0 = Infinity,
          z0 = Infinity,
          x1 = -Infinity,
          y1 = -Infinity,
          z1 = -Infinity
        const to = Math.min(ids.length, (i + 1) * stride)
        for (let j = i * stride; j < to; j++) {
          const a = ids[j] * step + pos.offset,
            x = data[a],
            y = data[a + 1],
            z = data[a + 2]
          x0 = Math.min(x0, x)
          y0 = Math.min(y0, y)
          z0 = Math.min(z0, z)
          x1 = Math.max(x1, x)
          y1 = Math.max(y1, y)
          z1 = Math.max(z1, z)
        }
        bounds[k] = x0
        bounds[k + 4] = y0
        bounds[k + 8] = z0
        bounds[k + 12] = x1
        bounds[k + 16] = y1
        bounds[k + 20] = z1
      }
      next = (first + size + 3) & ~3
      // Adapt a static, already batched Mesh to r180's WebGLRenderer, preserving
      // the interleaved vertices and the original index type without a copy.
      const mesh = new T.Mesh(source, material)
      Object.assign(mesh, {
        isBatchedMesh: true,
        _multiDrawCount: 0,
        _multiDrawStarts: new Int32Array(size),
        _multiDrawCounts: new Int32Array(size),
        _multiDrawInstances: null,
        colorTexture: null,
        _colorsTexture: null,
        _indirectTexture: lookup,
        _matricesTexture: identity,
        onBeforeShadow: T.BatchedMesh.prototype.onBeforeShadow,
      })
      const elementBytes = ids.BYTES_PER_ELEMENT
      const length = ids.length
      // Cache just the projection that produced the current range arrays.
      // A light or mirror pass replaces this key along with the contents.
      const previous = new T.Matrix4()
      let selected = false
      mesh.onBeforeRender = function (renderer, scene, camera) {
        matrix
          .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
          .multiply(this.matrixWorld)
        if (selected && previous.equals(matrix)) return
        previous.copy(matrix)
        selected = true
        frustum.setFromProjectionMatrix(matrix)
        for (let i = 0; i < 6; i++) {
          const p = frustum.planes[i]
          p.normal.toArray(clip, i * 4)
          clip[i * 4 + 3] = p.constant
        }
        const n = api.ranges(first, length, elementBytes)
        if (n < 0 || n > size) {
          this._multiDrawCount = 1
          this._multiDrawStarts[0] = 0
          this._multiDrawCounts[0] = length
          return
        }
        this._multiDrawCount = n
        for (let i = 0; i < n; i++) {
          this._multiDrawStarts[i] = starts[i]
          this._multiDrawCounts[i] = counts[i]
        }
      }
      return mesh
    }
  } catch {
    return null
  }
}
