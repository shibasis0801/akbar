import { unpackModels } from './people/archive.js'

// Transfer all six typed views with their single backing store.
self.onmessage = async ({ data }) => {
  try {
    const stream = data.stream().pipeThrough(new DecompressionStream('gzip'))
    const bytes = await new Response(stream).arrayBuffer()
    self.postMessage(unpackModels(bytes), [bytes])
  } catch {
    self.postMessage(null)
  }
}
