import type files from '../assets.json'

export type Asset = {url: string; name: string; size: string; bytes?: number; sha256?: string}
export type Assets = Record<keyof typeof files | 'motion' | 'studio', Asset>
