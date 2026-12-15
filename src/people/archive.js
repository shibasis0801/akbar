// Each position follows an XYZ triple. A motion sample follows 19 joint
// quaternions and a translation. Delta coding is modulo 65536 and lossless.
export const strides = { cast: 3, features: 3, rig: 0, motion: 79, expression: 0, wardrobe: 1 }

export function unpackModels(buffer) {
  const files = {},
    view = new DataView(buffer)
  let offset = 0
  for (const [name, stride] of Object.entries(strides)) {
    const length = view.getUint32(offset, true)
    offset += 4
    if (!length || offset + length > buffer.byteLength) throw Error('Invalid character data')
    if (stride) {
      const words = new Uint16Array(buffer, offset, length / 2)
      for (let i = stride; i < words.length; i++) words[i] += words[i - stride]
    }
    files[name] = new Uint8Array(buffer, offset, length)
    offset += (length + 3) & ~3
  }
  if (offset !== buffer.byteLength) throw Error('Invalid character archive length')
  return files
}
