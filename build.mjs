import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'

await build({
  entryPoints: ['app.js'],
  outfile: 'docs/app.js',
  bundle: true,
  minify: true,
  format: 'esm'
})

// GitHub Pages can serve either the repository root or docs/.
// Keep links, GLTFLoader requests and downloads relative to the same assets.
const page = await readFile('docs/index.html', 'utf8')
const charset = '<meta charset="utf-8">'
if (!page.includes(charset)) throw new Error('Missing charset in docs/index.html')
await writeFile('index.html', page.replace(charset, charset +
  '\n<!-- Generated from docs/index.html by npm run build. -->\n<base href="./docs/">\n'))
