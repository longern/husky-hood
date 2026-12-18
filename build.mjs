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

// A separate entry keeps the VRM runtime and the live UI out of the viewer.
await build({
  entryPoints: ['model/live/inline.js'],
  outfile: 'docs/mocap.js',
  loader: {'.html': 'text'},
  bundle: true,
  minify: true,
  legalComments: 'inline',
  format: 'esm'
})

// GitHub Pages can serve either the repository root or docs/.
// Keep links, GLTFLoader requests and downloads relative to the same assets.
// Version the live model and its paint guide so returning visitors get the
// new mesh even when GitHub Pages caches the old binary under the same name.
let page = await readFile('docs/index.html', 'utf8')
const asset = /\b(href|src|data-dome|data-back|data-normal|data-shadow|data-prints|data-module|data-avatar|data-tracking|data-hands|data-hmr)="((?:\.\.\/live\/)?[\w.-]+\.(?:css|js|glb|pdf|blend|bin|png|vrm))(?:\?v=[a-f0-9]+)?"/g
const hashes = new Map()
const sizes = new Map()
for (const [, , name] of page.matchAll(asset)) {
  if (!hashes.has(name)) {
    const bytes = await readFile('docs/' + name)
    sizes.set(name, (bytes.length / 1e6).toFixed(1) + ' MB')
    // Use a new cache key for the HMR loader after its pre-deploy 404.
    // Preserve existing URLs for the larger, already cached assets.
    const length = name === 'Live-HMR.bin' ? 16 : 12
    hashes.set(name, createHash('sha256').update(bytes).digest('hex').slice(0, length))
  }
}
page = page.replace(asset, (_, attr, file) => `${attr}="${file}?v=${hashes.get(file)}"`)
page = page.replace(/(<span data-size="([\w.-]+)">)[^<]*/g, (_, tag, name) => {
  if (!sizes.has(name)) throw new Error('Unknown download ' + name)
  return tag + sizes.get(name)
})
const charset = '<meta charset="utf-8">'
if (!page.includes(charset)) throw new Error('Missing charset in docs/index.html')
await writeFile('docs/index.html', page)
await writeFile('index.html', page.replace(charset, charset +
  '\n<!-- Generated from docs/index.html by npm run build. -->\n<base href="./docs/">\n'))
