import {renderToString} from 'preact-render-to-string'
import {App} from './app/App'
import type {Assets} from './app/assets'

export function prerender(assets: Assets) {
  return renderToString(<App assets={assets} />)
}
