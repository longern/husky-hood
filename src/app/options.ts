export const gazes = {original: '原版', soft: '亲和', balanced: '清朗', keen: '锐利'}
export type Gaze = keyof typeof gazes
export const finishes = ['哑光', '缎光', '亮光'] as const
export const presets = [
  ['front', '正面'], ['30', '30°'], ['45', '45°'], ['side', '侧面'],
  ['back', '背面'], ['top', '顶部'], ['eyes', '眼部'], ['zipper', '拉链']
] as const
export type Preset = typeof presets[number][0]
const legacyViews = ['32', 'oblique', 'temple', 'temple-other', 'outer-eye',
  'rear-crown', 'lip', 'brow-front', 'brow-45', 'brow-side'] as const
export type View = Preset | typeof legacyViews[number]
const views: readonly string[] = [...presets.map(([id]) => id), ...legacyViews]

export type Options = {
  mask: boolean
  head: boolean
  mesh: boolean
  grain: boolean
  finish: number
  translucent: boolean
  opacity: number
  noEars: boolean
  zipper: boolean
  eyeMesh: boolean
  eyePaint: boolean
  gaze: Gaze
}

export function parseOptions(search = ''): {view: View; options: Options} {
  const params = new URLSearchParams(search)
  const requested = params.get('view') ?? ''
  const view = views.includes(requested) ? requested as View : 'front'
  const gaze = params.get('gaze') ?? ''
  const alpha = Number(params.get('opacity'))
  const translucent = alpha >= 5 && alpha <= 95
  const bare = params.get('mask') === 'off'
  const eyePaint = params.get('eyePaint') === 'on'
  const eyes = params.get('eyeMesh') ?? (bare || eyePaint ? 'off' : 'on')
  return {view, options: {
    mask: !bare || translucent, head: true, mesh: false, grain: true,
    finish: view === 'oblique' || view.startsWith('temple') ? 2 : 1,
    translucent, opacity: translucent ? Math.round(alpha / 5) * 5 : 35,
    noEars: params.get('ears') === 'off', zipper: params.get('zipper') !== 'off',
    eyeMesh: eyes === 'on', eyePaint,
    gaze: Object.hasOwn(gazes, gaze) ? gaze as Gaze : 'original'
  }}
}

export type Switch = 'mask' | 'head' | 'eyePaint' | 'translucent' | 'mesh' | 'grain'

// A hidden layer can retain its settings. Turning on an effect reveals its target.
export function toggle(options: Options, key: Switch): Options {
  const next = {...options, [key]: !options[key]}
  if (key === 'head' && !next.head) next.mask = true
  if (key === 'mask' && !next.mask) next.head = true
  if (key === 'eyePaint' && next.eyePaint) next.head = true
  if (key === 'translucent' && next.translucent) next.mask = next.head = true
  return next
}
