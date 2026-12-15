import { readFile, writeFile } from 'node:fs/promises'
import { MeshoptSimplifier } from 'meshoptimizer'
// The far mesh shares vertex attributes and texture coordinates with the near mesh.
await MeshoptSimplifier.ready
for (const key of ['brass', 'fruit', 'wicker', 'bowl']) {
  const stem = 'public/props/' + key
  const spec = JSON.parse(await readFile(stem + '.gltf', 'utf8')),
    data = await readFile(stem + '.bin')
  const prim = spec.meshes[0].primitives[0]
  function accessor(n, dim) {
    const a = spec.accessors[n],
      v = spec.bufferViews[a.bufferView]
    const fmt = { 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[a.componentType]
    if (v.byteStride) throw Error('Expected tightly packed mesh')
    return new fmt(
      data.buffer,
      data.byteOffset + (a.byteOffset || 0) + (v.byteOffset || 0),
      a.count * dim,
    )
  }
  const pos = accessor(prim.attributes.POSITION, 3),
    ix = new Uint32Array(accessor(prim.indices, 1))
  const [out, err] = MeshoptSimplifier.simplify(
    ix,
    pos,
    3,
    3 * { brass: 382, fruit: 280, wicker: 1700, bowl: 530 }[key],
    0.018,
  )
  if (pos.length / 3 >= 65535) throw Error('Needs 32 bit indices')
  await writeFile(stem + '-lod.bin', new Uint16Array(out))
  console.log(key, ix.length / 3, 'to', out.length / 3, 'triangles, error', err.toFixed(4))
}
