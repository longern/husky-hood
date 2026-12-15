import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

await build({
  entryPoints: ['app.js'],
  outfile: 'docs/app.js',
  bundle: true,
  minify: true,
  format: 'esm'
})

// GitHub Pages can serve either the repository root or docs/.
// Keep links, GLTFLoader requests and downloads relative to the same assets.
// Version the live model and its paint guide so returning visitors get the
// new mesh even when GitHub Pages caches the old binary under the same name.
let page = await readFile('docs/index.html', 'utf8')
const asset = /\b(href|src|data-model|data-guide|data-blend|data-default-blend)="([\w.-]+\.(?:js|glb|pdf|blend))(?:\?v=[a-f0-9]+)?"/g
const hashes = new Map()
for (const [, , name] of page.matchAll(asset)) {
  if (!hashes.has(name)) {
    const bytes = await readFile('docs/' + name)
    hashes.set(name, createHash('sha256').update(bytes).digest('hex').slice(0, 12))
  }
}
page = page.replace(asset, (_, attr, file) => `${attr}="${file}?v=${hashes.get(file)}"`)
const charset = '<meta charset="utf-8">'
if (!page.includes(charset)) throw new Error('Missing charset in docs/index.html')
await writeFile('docs/index.html', page)
await writeFile('index.html', page.replace(charset, charset +
  '\n<!-- Generated from docs/index.html by npm run build. -->\n<base href="./docs/">\n'))
