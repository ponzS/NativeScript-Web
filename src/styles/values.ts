export const viewTypes = new Set(
  `Frame Page ActionBar ActionItem NavigationButton StackLayout RootLayout DockLayout GridLayout WrapLayout AbsoluteLayout FlexboxLayout ContentView ScrollView ListView Repeater ProxyViewContainer Placeholder SplitView LiquidGlass LiquidGlassContainer Button TextField TextView SearchBar HtmlView WebView Image Label Span FormattedString Switch Slider Progress ActivityIndicator DatePicker TimePicker ListPicker SegmentedBar SegmentedBarItem TabView TabViewItem View`.split(
    ' ',
  ),
)

const lengths =
  /^(?:(?:min-|max-)?(?:width|height)|margin(?:-.+)?|padding(?:-.+)?|border(?:-.+)?-(?:radius|width)|font-size|gap|row-gap|column-gap|top|right|bottom|left|flex-basis|translate)$/
const aliases: Record<string, string> = {
  'text-alignment': 'text-align',
  'vertical-alignment': 'align-self',
  'horizontal-alignment': 'justify-self',
  'horizontal-align': 'justify-self',
  'vertical-align': 'align-self',
  'placeholder-color': '--ns-placeholder',
  'background-image-mode': 'background-size',
  'text-wrap': 'white-space',
}
const align: Record<string, string> = {
  left: 'start',
  top: 'start',
  right: 'end',
  bottom: 'end',
  middle: 'center',
}
export function cssValue(key: string, raw: unknown): [string, string] {
  const prop = key.startsWith('--') ? key : key.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())
  let value = raw == null ? '' : String(raw)
  if (lengths.test(prop) && raw && typeof raw === 'object' && 'unit' in raw && 'value' in raw) {
    const n = Number(raw.value)
    if (raw.unit === '%') value = `${n * 100}%`
    else if (raw.unit === 'dip') value = `${n}px`
    else if (raw.unit === 'px') value = `${n / (globalThis.devicePixelRatio || 1)}px`
  }
  if (lengths.test(prop)) value = value.replace(/(^|\s)(-?(?:\d*\.)?\d+)(?:dip)?(?=$|\s)/g, '$1$2px')
  if (/^(horizontal|vertical)-align(ment)?$/.test(prop)) value = align[value] ?? value
  if (prop === 'text-wrap' && /^(true|false)$/.test(value)) value = value === 'true' ? 'pre-wrap' : 'nowrap'
  if (prop === 'visibility' && value === 'collapse') return ['display', 'none']
  if (prop === 'letter-spacing' && /^-?[\d.]+$/.test(value)) value += 'em'
  // Core Color.hex already uses CSS RGBA; legacy NativeScript literals use ARGB.
  if (raw && typeof raw === 'object' && 'hex' in raw && typeof raw.hex === 'string') value = raw.hex
  else if (/^#[\da-f]{8}$/i.test(value)) value = '#' + value.slice(3) + value.slice(1, 3)
  return [aliases[prop] ?? prop, value]
}
export function tracks(raw: string) {
  return raw
    .split(/[,\s]+/)
    .filter(Boolean)
    .map((t) => {
      if (/^(?:\d*\.)?\d*\*$/.test(t)) return `minmax(0,${t.slice(0, -1) || 1}fr)`
      return cssValue('width', t)[1]
    })
    .join(' ')
}
