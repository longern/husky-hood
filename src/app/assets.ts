import type files from '../assets.json'

export type Asset = {url: string; name: string; size: string}
export type Assets = Record<keyof typeof files | 'motion', Asset>
