import { build } from 'esbuild'
import { rm, cp, readFile, writeFile, mkdir } from 'node:fs/promises'
await rm('dist', { recursive: true, force: true })
await mkdir('dist')
await cp('public', 'dist', { recursive: true })
const result = await build({
  entryPoints: ['src/start.js'],
  bundle: true,
  format: 'esm',
  splitting: true,
  minify: true,
  outdir: 'dist',
  metafile: true,
  entryNames: '[name]-[hash]',
  loader: { '.bin': 'binary' },
  legalComments: 'eof',
  target: ['safari17', 'chrome116', 'firefox118'],
})
const main = Object.keys(result.metafile.outputs).find((x) => x.startsWith('dist/start-'))
// Start the main controls and their shared dependency in parallel with the
// landscape shell. Leave the larger renderer for the game to request.
const preload = Object.keys(result.metafile.outputs)
  .filter((path) => /^dist\/(app|chunk)-[^/]+\.js$/.test(path))
  .map((path) => '<link rel="modulepreload" href="' + path.slice(4) + '" />')
  .join('\n    ')
await writeFile(
  'dist/index.html',
  (await readFile('index.html', 'utf8'))
    .replace('/src/start.js', main.slice(4))
    .replace('</head>', preload + '\n  </head>'),
)
