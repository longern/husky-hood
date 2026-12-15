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
for (const name of ['app.js', 'AM-056-tinted.glb', 'Husky.glb', 'Paint-Guide.pdf']) {
  const digest = createHash('sha256').update(await readFile('docs/' + name)).digest('hex').slice(0, 12)
  page = page.replace(/(href|src)="([^"?]+)(?:\?v=[a-f0-9]+)?"/g, (match, attr, file) =>
    file === name ? `${attr}="${file}?v=${digest}"` : match)
}
const charset = '<meta charset="utf-8">'
if (!page.includes(charset)) throw new Error('Missing charset in docs/index.html')
await writeFile('docs/index.html', page)
await writeFile('index.html', page.replace(charset, charset +
  '\n<!-- Generated from docs/index.html by npm run build. -->\n<base href="./docs/">\n'))
