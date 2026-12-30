import {build as bundle} from 'esbuild'
import {build} from 'vite'
import {createHash} from 'node:crypto'
import {mkdir, readFile, readdir, unlink, writeFile} from 'node:fs/promises'
import {asset, catalog, page, livePage, trackingAssets, motionFiles} from './page.mjs'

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

const playerOnly = process.argv.includes('--player')
const assets = await catalog(false, playerOnly)
const [{output}] = await build(playerOnly?{mode:'player'}:{})
const files = new Map(output.map(file => [file.fileName, file.type === 'chunk' ? file.code : file.source]))
function reference(name) {
  const content = files.get(name)
  return asset(name, Buffer.byteLength(content), createHash('sha256').update(content).digest('hex'))
}
assets.motion = reference('mocap.js')
assets.studio = reference('studio.js')
if (playerOnly) {
  for (const id of [...trackingAssets, ...Object.keys(motionFiles)]) {
    const {name} = assets[id]
    files.set(name, await readFile('docs/' + name))
  }
  for (const file of ['THREE-LICENSE.txt','PREACT-LICENSE.txt']) files.set(file, await readFile(file))
  files.set('APACHE-2.0.txt', await readFile('model/live/vendor/APACHE-2.0.txt'))
  files.set('THREE-VRM-LICENSE.txt', await readFile('model/live/vendor/THREE-VRM-LICENSE.txt'))
  files.set('MTOON-LICENSE.txt', await readFile('node_modules/@pixiv/three-vrm-materials-mtoon/LICENSE'))
  files.set('index.html', (await livePage(assets)).replace('<base href="../docs/">', ''))
} else {
  files.set('viewer.css', await readFile('src/viewer.css'))
  const settings = {
    markup: await prerender(assets),
    css: reference('viewer.css').url,
    app: reference('app.js').url
  }
  await writeFile('index.html', await page(assets, {...settings, base:true}))
  await writeFile('live/index.html', await livePage(assets))
  files.set('index.html', await page(assets, settings))
}
const out = playerOnly ? 'build/player/' : 'docs/'

// Only chunks/ belongs to Vite. Never empty docs/, which also holds the
// fitted models, print files and standalone tracking packages.
await mkdir(out + 'chunks', {recursive: true})
if (playerOnly) await mkdir(out + 'motions', {recursive: true})
for (const [name, contents] of files) {
  await writeFile(out + name, contents)
  console.log(name, Buffer.byteLength(contents), 'bytes')
}
for (const name of await readdir(out + 'chunks')) {
  if (/^[\w.-]+-[\w-]{8}\.js$/.test(name) && !files.has('chunks/' + name)) {
    await unlink(out + 'chunks/' + name)
  }
}
