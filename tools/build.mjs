import { opening } from './opening.mjs'
import { build } from 'esbuild'
import { basename } from 'node:path'
import { strides } from '../src/people/archive.js'
import { rm, cp, readFile, writeFile, mkdir } from 'node:fs/promises'
await rm('dist', { recursive: true, force: true })
await mkdir('dist')
await cp('public', 'dist', { recursive: true })
const { poster, backdrop, pack, people, fallback } = await opening()
const worker = await build({
  entryPoints: ['src/unpack.js'],
  bundle: true,
  minify: true,
  outdir: 'dist',
  metafile: true,
  entryNames: '[name]-[hash]',
  target: 'es2020',
})
const unpacker = Object.keys(worker.metafile.outputs)[0].slice(4)
const result = await build({
  define: {
    __UNPACKER__: JSON.stringify(unpacker),
    __OPENING__: JSON.stringify(pack),
    __PEOPLE__: JSON.stringify(people),
    __RAW_PEOPLE__: JSON.stringify(fallback),
  },
  // Keep 2.3 MB of binary data out of the JS parser. Imports share the
  // same promise that the title starts alongside the dynamic engine import.
  plugins: [
    {
      name: 'character-data',
      setup(build) {
        build.onLoad({ filter: /[\\/]people[\\/]\w+\.bin$/ }, ({ path }) => {
          const key = basename(path, '.bin')
          if (!Object.hasOwn(strides, key)) throw Error('Unknown character file ' + key)
          return {
            contents: "import { models } from '../opening.js'; export default (await models())." + key,
          }
        })
      },
    },
  ],
  entryPoints: ['src/start.js'],
  bundle: true,
  format: 'esm',
  splitting: true,
  minify: true,
  outdir: 'dist',
  metafile: true,
  entryNames: '[name]-[hash]',
  loader: { '.bin': 'binary', '.wasm': 'binary' },
  legalComments: 'eof',
  target: ['safari17', 'chrome116', 'firefox118'],
})
const main = Object.keys(result.metafile.outputs).find((x) => x.startsWith('dist/start-'))
// The title reads the save and enables input independently of the renderer.
const preload = Object.keys(result.metafile.outputs)
  .filter((path) => /^dist\/(app|chunk)-[^/]+\.js$/.test(path))
  .map((path) => '<link rel="modulepreload" href="' + path.slice(4) + '" />')
  .join('\n    ')
await writeFile(
  'dist/index.html',
  (await readFile('index.html', 'utf8'))
    .replace('/src/start.js', main.slice(4))
    .replace('href="/art/court.jpg"', 'href="' + poster + '"')
    .replace('</head>', preload + '\n  </head>'),
)

await writeFile(
  'dist/game.css',
  (await readFile('public/game.css', 'utf8'))
    .replace('/art/court.jpg', poster)
    .replace('var(--backdrop, none)', 'url(data:image/webp;base64,' + backdrop + ')'),
)
const immutable = [
  unpacker,
  poster,
  pack,
  people,
  fallback,
  ...Object.keys(result.metafile.outputs).map((path) => path.slice(4)),
]
await writeFile(
  'dist/_headers',
  (await readFile('public/_headers', 'utf8')) +
    immutable.map((path) => path + '\n  Cache-Control: public, max-age=31536000, immutable\n').join(''),
)
