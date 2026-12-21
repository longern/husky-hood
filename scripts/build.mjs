import {build as bundle} from 'esbuild'
import {build} from 'vite'
import {createHash} from 'node:crypto'
import {mkdir, readFile, readdir, unlink, writeFile} from 'node:fs/promises'
import {asset, catalog, page, livePage} from './page.mjs'

// Render the same component tree at build time. There is no Node server on
// Pages. The client hydrates this shell and loads Three.js independently.
async function prerender(assets) {
  const result = await bundle({
    entryPoints: ['src/prerender.tsx'], write: false, bundle: true, platform: 'node',
    format: 'esm', minify: true, external: ['../viewer/index']
  })
  const module = await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].contents).toString('base64'))
  return module.prerender(assets)
}

const assets = await catalog()
const [{output}] = await build()
const files = new Map(output.map(file => [file.fileName, file.type === 'chunk' ? file.code : file.source]))
files.set('viewer.css', await readFile('src/viewer.css'))
function reference(name) {
  const content = files.get(name)
  return asset(name, Buffer.byteLength(content), createHash('sha256').update(content).digest('hex'))
}
assets.motion = reference('mocap.js')
assets.studio = reference('studio.js')
const settings = {
  markup: await prerender(assets),
  css: reference('viewer.css').url,
  app: reference('app.js').url
}
const root = await page(assets, {...settings, base: true})
files.set('index.html', await page(assets, settings))

// Only chunks/ belongs to Vite. Never empty docs/, which also holds the
// fitted models, print files and standalone tracking packages.
await mkdir('docs/chunks', {recursive: true})
for (const [name, contents] of files) {
  await writeFile('docs/' + name, contents)
  console.log(name, Buffer.byteLength(contents), 'bytes')
}
await writeFile('index.html', root)
await writeFile('live/index.html', await livePage(assets))
for (const name of await readdir('docs/chunks')) {
  if (/^[\w.-]+-[\w-]{8}\.js$/.test(name) && !files.has('chunks/' + name)) {
    await unlink('docs/chunks/' + name)
  }
}
