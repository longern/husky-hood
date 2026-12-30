import {createHash} from 'node:crypto'
import {createReadStream} from 'node:fs'
import {readFile, stat} from 'node:fs/promises'
import files from '../src/assets.json' with {type: 'json'}

import motions from '../docs/motions/catalog.json' with {type: 'json'}

export const motionFiles = Object.fromEntries(Object.keys(motions).map(id => ['clip_'+id, 'motions/'+id+'.vrma']))
export const trackingAssets = ['tracking','poseFull','poseLite','face','hands','hmr','glr']
const liveAssets = ['avatar','husky2','shiba','tiger','graydog',...trackingAssets,...Object.keys(motionFiles)]

// Keep the old cache keys for large binaries, including the longer HMR key.
export function asset(name, bytes, hash) {
  const length = name === 'Live-HMR.bin' ? 16 : 12
  const url = hash ? name + '?v=' + hash.slice(0, length) : name
  return {name, url, size: (bytes / 1e6).toFixed(1) + ' MB'}
}

export async function catalog(dev = false, playerOnly = false) {
  const result = {}
  for (const [id, name] of Object.entries({...files,...motionFiles})) {
    if (playerOnly && !trackingAssets.includes(id) && !motionFiles[id]) continue
    const path = 'docs/' + name
    const {size} = await stat(path)
    const hash = createHash('sha256')
    if (!dev) for await (const chunk of createReadStream(path)) hash.update(chunk)
    const digest = dev ? null : hash.digest('hex')
    result[id] = asset(name, size, digest)
    if (!dev && liveAssets.includes(id)) {
      Object.assign(result[id], {bytes: size, sha256: digest})
    }
  }
  return result
}

export async function page(assets, {css, app, markup = '', base = false}) {
  const template = await readFile('src/index.html', 'utf8')
  const head = [
    '<!-- Generated from src/index.html and Preact. Edit src/ and run npm run build. -->',
    ...(base ? ['<base href="./docs/">'] : []),
    '<link rel="stylesheet" href="' + css + '">'
  ]
  return template.replace('<!-- head -->', head.join('\n'))
    .replace('<!-- app -->', () => markup)
    .replace('<!-- assets -->', () => JSON.stringify(assets).replaceAll('<', '\\u003c'))
    .replace('/src/main.tsx', app)
}

export async function livePage(assets) {
  const template = await readFile('src/motion/standalone.html', 'utf8')
  const references = Object.fromEntries(['studio','motion',...liveAssets].map(id => [id, assets[id]]))
  return template.replace('<!-- assets -->', () => JSON.stringify(references).replaceAll('<', '\\u003c'))
}
