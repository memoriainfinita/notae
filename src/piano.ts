import { PianoChord, StyleOptions } from './types'
import { CHROMATIC, readNote, spelledDegree } from './utils'
import { esc, nameText, readableOn, resolveStyle, svgWrap } from './svg'

// X position of each semitone in white-key-width units from the left of the octave.
// All values are pure fractions — no pixel rounding — so positions scale correctly with wW.
const SEMITONE_POS = [
  0,     // C  white
  0.72,  // C# black
  1,     // D  white
  1.82,  // D# black
  2,     // E  white
  3,     // F  white
  3.72,  // F# black
  4,     // G  white
  4.65,  // G# black
  5,     // A  white
  5.72,  // A# black
  6,     // B  white
]
const IS_BLACK = [false, true, false, true, false, false, true, false, true, false, true, false]

/** Absolute semitone (C0 = 0) of a name with octave. Any accidentals; the octave belongs to
 *  the letter, so Cb4 is the B below C4 and B#3 is C4. */
function parseNote(str: string): number | null {
  const n = readNote(str)
  if (!n || n.octave === null) return null
  const abs = n.octave * 12 + n.semitones
  return abs < 0 ? null : abs
}

/**
 * The keys drawn. Both ends are white: a range that stops on a black key takes the white one
 * beside it. Without `range`, C3–B4 and as many whole octaves more as the notes need.
 */
function keyRange(chord: PianoChord, active: Set<number>): [number, number] {
  let from = parseNote(chord.range?.from ?? '') ?? Math.floor(Math.min(36, ...active) / 12) * 12
  let to = parseNote(chord.range?.to ?? '') ?? Math.floor(Math.max(59, ...active) / 12) * 12 + 11
  if (from > to) [from, to] = [to, from]
  return [IS_BLACK[from % 12] ? from - 1 : from, IS_BLACK[to % 12] ? to + 1 : to]
}

/**
 * Renders a piano/keyboard chord or scale diagram as an SVG string.
 *
 * @param chord - Chord or scale data. Keys are in scientific pitch notation (`'C4'`, `'Bb3'`…). See `PianoChord`.
 * @param style - Optional visual overrides. See `StyleOptions`.
 * @returns A self-contained SVG string. Inject it directly into the DOM via `innerHTML`.
 *
 * @example
 * document.getElementById('diagram').innerHTML = renderPiano({
 *   name: 'Cmaj7',
 *   keys: ['C4', 'E4', 'G4', 'B4'],
 * })
 */
export function renderPiano(chord: PianoChord, style?: StyleOptions): string {
  const s = resolveStyle(style)

  const activeSet = new Set(
    chord.keys.map(k => parseNote(k)).filter((n): n is number => n !== null)
  )
  const [fromAbs, toAbs] = keyRange(chord, activeSet)
  const fromOctave = Math.floor(fromAbs / 12)
  const fromOffset = SEMITONE_POS[fromAbs % 12]

  const wW = s.pianoWhiteKeyW
  const wH = s.pianoWhiteKeyH
  // All dimensions are fractions of wW/wH — no rounding — so scaling is always correct
  const bW = wW * s.pianoBlackKeyWidthRatio
  const bH = wH * s.pianoBlackKeyHeightRatio
  // pianoBlackKeyShift is a fraction of wW (range ~-0.2 to +0.2)
  const shift = s.pianoBlackKeyShift * wW

  let whiteCount = 0
  for (let abs = fromAbs; abs <= toAbs; abs++) {
    if (!IS_BLACK[abs % 12]) whiteCount++
  }

  const dotR = s.pianoDotRadius
  const p = s.diagramPadding
  const labelsAtTop = s.pianoNoteLabelPosition === 'top'
  const padLeft = 10 + p
  const noteLabelH = s.showPianoNoteLabels ? s.pianoNoteLabelSize + s.pianoNoteLabelGap + 2 + s.pianoNoteLabelOffset : 0
  const padTop = s.chordNameY + s.chordNameGapP + (labelsAtTop ? noteLabelH : 0) + p
  const padBottom = 16 + p + (labelsAtTop ? 0 : noteLabelH)
  const totalW = padLeft * 2 + whiteCount * wW
  const totalH = padTop + wH + padBottom

  function keyX(abs: number): number {
    const oct = Math.floor(abs / 12)
    const semi = abs % 12
    const pos = (oct - fromOctave) * 7 + SEMITONE_POS[semi] - fromOffset
    if (IS_BLACK[semi]) {
      return pos * wW - bW / 2 + shift
    }
    return pos * wW
  }

  let whites = ''
  let blacks = ''
  let dots   = ''

  // How the key is marked: its own fill, if any, and the dot and text on it
  const markOf = (abs: number) => {
    const idx = chord.keys.findIndex(k => parseNote(k) === abs)
    const own = chord.colors?.[idx]
    const color = own ? esc(own) : s.activeKeyColor
    const highlight = chord.highlights?.[idx] ?? s.pianoHighlight
    const lit = highlight === 'key' || highlight === 'both'
    const onLit = readableOn(color) ?? s.dotTextColor
    return {
      idx,
      fill: lit ? color : null,
      dot: highlight === 'key' ? null : lit ? onLit : color,   // on a key of its own color the dot would not be seen
      text: !lit ? s.dotTextColor : highlight === 'key' ? onLit : color,
    }
  }
  const drawMark = ({ idx, dot, text: textColor }: ReturnType<typeof markOf>, cx: number, cy: number) => {
    const finger = chord.fingers?.[idx] ?? 0
    if (dot) dots += `<circle cx="${cx}" cy="${cy}" r="${dotR}" fill="${dot}"/>`
    const degree = s.showDegrees && chord.root ? spelledDegree(chord.root, chord.keys[idx]) : ''
    const text = degree || (s.showFingerNumbers && finger > 0 ? String(finger) : '')
    if (text) dots += `<text x="${cx}" y="${cy}" text-anchor="middle" dy="0.35em" font-family="${s.fontFamily}" font-size="${s.pianoFingerNumberSize}" fill="${textColor}">${esc(text)}</text>`
  }

  for (let abs = fromAbs; abs <= toAbs; abs++) {
    const semi = abs % 12
    const black = IS_BLACK[semi]
    const mark = activeSet.has(abs) ? markOf(abs) : null
    const x = padLeft + keyX(abs)
    const dataNote = `data-note="${CHROMATIC[semi]}${Math.floor(abs / 12)}"`

    if (!black) {
      whites += `<rect ${dataNote} x="${x}" y="${padTop}" width="${wW}" height="${wH}" rx="${s.pianoWhiteKeyRadius}" fill="${mark?.fill ?? s.pianoWhiteKeyColor}" stroke="${s.pianoWhiteKeyStrokeColor}" stroke-width="${s.pianoKeyStrokeWidth}"/>`
      if (mark) drawMark(mark, x + wW / 2, padTop + wH - dotR - s.pianoWhiteDotOffset)
    } else {
      blacks += `<rect ${dataNote} x="${x}" y="${padTop}" width="${bW}" height="${bH}" rx="${s.pianoBlackKeyRadius}" fill="${mark?.fill ?? s.pianoBlackKeyColor}" stroke="${s.pianoBlackKeyStrokeColor}" stroke-width="${s.pianoKeyStrokeWidth}"/>`
      if (mark) drawMark(mark, x + bW / 2, padTop + bH - dotR - s.pianoBlackDotOffset)
    }
  }

  // Note labels below keyboard
  let noteLabels = ''
  if (s.showPianoNoteLabels) {
    const labelYBase = labelsAtTop
      ? s.chordNameY + s.chordNameGapP + p + s.pianoNoteLabelSize
      : padTop + wH + s.pianoNoteLabelGap + s.pianoNoteLabelSize
    for (const key of chord.keys) {
      const abs = parseNote(key)
      if (abs === null || abs < fromAbs || abs > toAbs) continue
      const semi = abs % 12
      const black = IS_BLACK[semi]
      const x = padLeft + keyX(abs)
      const cx = black ? x + bW / 2 : x + wW / 2
      const labelY = labelsAtTop
        ? (black ? labelYBase - s.pianoNoteLabelOffset : labelYBase)
        : (black ? labelYBase : labelYBase + s.pianoNoteLabelOffset)
      const labelColor = black ? s.pianoBlackKeyLabelColor : s.stringLabelColor
      const noteName = key.trim().replace(/-?\d+$/, '').replace(/^[a-g]/, c => c.toUpperCase())
      noteLabels += `<text x="${cx}" y="${labelY}" text-anchor="middle" font-family="${s.fontFamily}" font-size="${s.pianoNoteLabelSize}" fill="${labelColor}">${esc(noteName)}</text>`
    }
  }

  const name = nameText(chord.name, totalW / 2, s.chordNameY + p, totalW, s)
  return svgWrap(totalW, totalH, s, chord.name, name + dots + noteLabels, whites + blacks)
}
