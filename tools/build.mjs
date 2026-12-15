import { build } from 'esbuild'
import { rm, cp, readFile, writeFile, mkdir } from 'node:fs/promises'
await rm('dist', { recursive: true, force: true })
await mkdir('dist')
await cp('public', 'dist', { recursive: true })
const result = await build({
  entryPoints: ['src/app.js'],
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
const main = Object.keys(result.metafile.outputs).find((x) => x.startsWith('dist/app-'))
await writeFile(
  'dist/index.html',
  (await readFile('index.html', 'utf8')).replace('/src/app.js', main.slice(4)),
)
