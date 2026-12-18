import {hydrate, render} from 'preact'
import {App} from './app/App'
import type {Assets} from './app/assets'

const assets: Assets = JSON.parse(document.getElementById('assets')!.textContent!)
const root = document.getElementById('app')!
const mount = root.firstElementChild ? hydrate : render
mount(<App assets={assets} />, root)

if (import.meta.hot) {
  import.meta.hot.accept()
  import.meta.hot.dispose(() => render(null, root))
}
