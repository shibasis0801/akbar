import { maps } from './surfaces.js'
import { unpackModels } from './people/archive.js'

async function download(url, report) {
  const response = await fetch(url)
  if (!response.ok) throw Error('Could not load ' + url)
  const total = Number(response.headers.get('Content-Length'))
  const reader = response.body.getReader()
  const parts = []
  let loaded = 0
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    parts.push(value)
    loaded += value.byteLength
    if (total) report(Math.min(1, loaded / total))
  }
  report(1)
  return new Blob(parts)
}
let archive
export function models(report = () => {}) {
  return (archive ??= loadModels(report))
}
// Start downloading the worker alongside the pack. Preserve the Blob so a
// blocked worker or a failed transfer can use the same archive locally.
function unpacker() {
  let worker, finish
  const ready = new Promise((resolve) => {
    finish = resolve
  })
  try {
    worker = new Worker(__UNPACKER__)
    worker.onmessage = ({ data }) => finish(data)
    worker.onerror = (event) => {
      event.preventDefault()
      finish(null)
    }
    worker.onmessageerror = () => finish(null)
  } catch {
    return null
  }
  return {
    async decode(pack) {
      const timer = setTimeout(() => finish(null), 4000)
      try {
        worker.postMessage(pack)
        return await ready
      } catch {
        return null
      } finally {
        clearTimeout(timer)
      }
    },
    close: () => worker.terminate(),
  }
}
async function loadModels(report) {
  if (typeof DecompressionStream !== 'undefined') {
    const decoder = unpacker()
    try {
      const bytes = await download(__PEOPLE__, report)
      const models = await decoder?.decode(bytes)
      if (models) {
        performance.mark('sikri-cast-worker')
        return models
      }
      const stream = bytes.stream().pipeThrough(new DecompressionStream('gzip'))
      return unpackModels(await new Response(stream).arrayBuffer())
    } catch (e) {
      console.warn('Retrying with uncompressed character data', e)
    } finally {
      decoder?.close()
    }
  }
  return unpackModels(await (await download(__RAW_PEOPLE__, report)).arrayBuffer())
}

// Decode while the renderer downloads. A missing or corrupt pack falls back
// to the individual textures.
export async function opening(report) {
  try {
    const blob = await download(__OPENING__, report)
    const header = new DataView(await blob.arrayBuffer())
    const images = {},
      refinements = []
    let offset = 0
    await Promise.all(
      Object.keys(maps).map(async (key) => {
        const length = header.getInt32(offset, true)
        offset += 4
        const end = offset + Math.abs(length)
        if (!length || end > blob.size) throw Error('Invalid opening surface')
        const mime = header.getUint8(offset) === 0xff ? 'image/jpeg' : 'image/webp'
        const url = URL.createObjectURL(blob.slice(offset, end, mime))
        offset = end
        if (length > 0) refinements.push(key)
        try {
          const img = new Image()
          img.src = url
          await img.decode()
          images[key] = img
        } finally {
          URL.revokeObjectURL(url)
        }
      }),
    )
    if (offset !== blob.size) throw Error('Invalid opening pack')
    return { images, refinements }
  } catch (e) {
    console.warn('Loading individual textures', e)
    return null
  }
}
