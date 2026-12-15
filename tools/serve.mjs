import http from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve } from 'node:path'
const mime = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.gltf': 'model/gltf+json',
  '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.aac': 'audio/aac',
  '.mp3': 'audio/mpeg',
}
export function serve(port = 0) {
  const server = http.createServer(async (req, res) => {
    try {
      const name = new URL(req.url, 'http://localhost').pathname,
        p = resolve('dist', '.' + (name === '/' ? '/index.html' : name))
      if (!p.startsWith(resolve('dist') + '/')) throw Error('outside')
      const body = await readFile(p)
      res.writeHead(200, {
        'Content-Type': mime[extname(p)] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
      })
      res.end(body)
    } catch {
      res.writeHead(404)
      res.end()
    }
  })
  return new Promise((r) => server.listen(port, '127.0.0.1', () => r(server)))
}
if (process.argv[1].endsWith('/serve.mjs'))
  console.log('Listening on http://127.0.0.1:' + (await serve(4182)).address().port)
