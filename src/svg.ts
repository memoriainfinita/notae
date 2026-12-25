import { StyleOptions, DEFAULT_STYLE } from './types'

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

/** Text that is safe inside an SVG string, in a tag's content or in an attribute. */
export function esc(value: unknown): string {
  return String(value).replace(/[&<>"']/g, c => ENTITIES[c])
}

/** Black or white, whichever reads better on a color; null when the color is not written in hex. */
export function readableOn(color: string): string | null {
  const m = color.trim().match(/^#([\da-f]{3}|[\da-f]{6})$/i)
  if (!m) return null
  const hex = m[1].length === 3 ? [...m[1]].map(c => c + c).join('') : m[1]
  const [r, g, b] = [0, 2, 4].map(i => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return luminance > 0.179 ? '#000000' : '#ffffff'   // where both contrast the same
}

/** The style with its defaults. `undefined` counts as not given; every string comes out escaped. */
export function resolveStyle(style: StyleOptions = {}): Required<StyleOptions> {
  const s: Record<string, unknown> = { ...DEFAULT_STYLE }
  for (const [key, value] of Object.entries(style)) {
    if (value !== undefined) s[key] = typeof value === 'string' ? esc(value) : value
  }
  return s as Required<StyleOptions>
}

/** The filter of `filterStyle`, or null for `'clean'`. */
function buildFilter(s: Required<StyleOptions>): { id: string; def: string } | null {
  let attrs = '', body = ''
  if (s.filterStyle === 'shadow') {
    body = `<feDropShadow dx="${s.shadowX}" dy="${s.shadowY}" stdDeviation="${s.shadowBlur}" flood-color="${s.shadowColor}" flood-opacity="${s.shadowOpacity}"/>`
  } else if (s.filterStyle === 'glow') {
    attrs = ' x="-15%" y="-15%" width="130%" height="130%"'
    body = `<feGaussianBlur in="SourceGraphic" stdDeviation="${s.glowBlur}" result="blur"/><feFlood flood-color="${s.glowColor}" flood-opacity="${s.glowOpacity}" result="color"/><feComposite in="color" in2="blur" operator="in" result="coloredGlow"/><feMerge><feMergeNode in="coloredGlow"/><feMergeNode in="SourceGraphic"/></feMerge>`
  } else return null
  // Ids are shared by the whole page: one per different filter, always the same for the same one
  let hash = 5381
  for (const c of body) hash = (hash * 33 + c.charCodeAt(0)) >>> 0
  const id = `notae-${hash.toString(36)}`
  return { id, def: `<filter id="${id}"${attrs}>${body}</filter>` }
}

/**
 * The whole SVG: border and background, then `under` (never filtered), then `inner`, filtered.
 * A diagram with a name is an image called by it for screen readers; one without is left to
 * the page, which names it.
 */
export function svgWrap(totalW: number, totalH: number, s: Required<StyleOptions>, name: string, inner: string, under = ''): string {
  const bw = s.borderWidth
  const half = bw / 2
  const svgW = totalW + 2 * bw
  const svgH = totalH + 2 * bw
  const filter = buildFilter(s)
  const label = name ? ` role="img" aria-label="${esc(name)}"` : ''
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-bw} ${-bw} ${svgW} ${svgH}" width="${svgW}" height="${svgH}"${label}>`
  if (filter) svg += `<defs>${filter.def}</defs>`
  if (s.backgroundColor !== 'transparent' || bw > 0) {
    svg += `<rect x="${-half}" y="${-half}" width="${totalW + bw}" height="${totalH + bw}" rx="${s.borderRadius}" fill="${s.backgroundColor}" stroke="${s.borderColor}" stroke-width="${bw}"/>`
  }
  svg += `${under}<g${filter ? ` filter="url(#${filter.id})"` : ''}>${inner}</g>`
  return svg + '</svg>'
}

// Widths of Arial Bold in thousandths of the font size: there is no DOM here to measure with
const WIDTHS: Record<string, string> = {
  278: ' ijlI.,/:;', 333: 'ft()-', 389: 'r', 500: 'z', 556: '0123456789#aceksvxyJ', 611: 'bdghnopquFLTZ',
  667: 'EPSVXY', 722: 'ABCDHKNRU', 778: 'wGOQ', 833: 'M', 889: 'm', 944: 'W',
}
const WIDTH_OF: Record<string, number> = {}
for (const [width, chars] of Object.entries(WIDTHS)) for (const c of chars) WIDTH_OF[c] = Number(width)

const MIN_NAME_SIZE = 8

/** The chord name, centred on `cx`. A name too long for the diagram is written smaller. */
export function nameText(name: string, cx: number, y: number, totalW: number, s: Required<StyleOptions>): string {
  let em = 0
  for (const c of name) em += (WIDTH_OF[c] ?? 750) / 1000
  const room = 2 * Math.min(cx, totalW - cx) - 4
  let size = s.chordNameSize, squeeze = ''
  if (em * size > room) {
    size = Math.min(size, Math.max(MIN_NAME_SIZE, Math.floor(room / em * 10) / 10))
    if (em * size > room) squeeze = ` textLength="${room}" lengthAdjust="spacingAndGlyphs"`
  }
  return `<text x="${cx}" y="${y}" text-anchor="middle" font-family="${s.fontFamily}" font-size="${size}" font-weight="bold" fill="${s.chordNameColor}"${squeeze}>${esc(name)}</text>`
}
