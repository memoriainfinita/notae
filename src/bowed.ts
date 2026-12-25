import { BowedChord, StyleOptions } from './types'
import { noteAtFret, degreeLabel } from './utils'
import { esc, nameText, resolveStyle, svgWrap } from './svg'

/**
 * The slots drawn. The first is `position`, or the lowest note when it is below; at position 1
 * the diagram starts at the nut. Without `numSlots`, as many as the notes need, four at least.
 */
function slotRange(chord: BowedChord): { first: number; numSlots: number } {
  const slots = chord.strings.flatMap(v => v ?? []).filter(v => v > 0)
  const position = chord.position ?? 1
  const first = position > 1 ? Math.min(position, ...slots) : 1
  return { first, numSlots: chord.numSlots ?? Math.max(4, Math.max(0, ...slots) - first + 1) }
}

/** The label of a string: its open note, or the one played with `stringLabelMode: 'notes'`. */
function stringLabel(chord: BowedChord, s: Required<StyleOptions>, i: number, slots: number[]): string {
  const open = chord.tuning?.[i] ?? ''
  if (s.stringLabelMode !== 'notes' || slots.length !== 1 || slots[0] < 0) return open
  return noteAtFret(open, slots[0], s.preferFlats) || open
}

/** What a dot says: a degree, a note name or a finger number. */
function dotText(chord: BowedChord, s: Required<StyleOptions>, i: number, slot: number): string {
  const open = chord.tuning?.[i]
  const label = !open ? ''
    : s.showDegrees && chord.root ? degreeLabel(chord.root, noteAtFret(open, slot))
    : s.showNoteNames ? noteAtFret(open, slot, s.preferFlats) : ''
  if (label) return label
  const finger = Array.isArray(chord.strings[i]) ? 0 : chord.fingers?.[i] ?? 0
  return s.showFingerNumbers && finger > 0 ? String(finger) : ''
}

function renderBowedH(chord: BowedChord, s: Required<StyleOptions>): string {
  const p = s.diagramPadding
  const numStrings = chord.strings.length
  const { first, numSlots } = slotRange(chord)
  const position = chord.position ?? 1
  const showNut = position === 1
  const tuning = chord.tuning ?? []

  const stringArrays: number[][] = chord.strings.map(v =>
    v === null ? [] : Array.isArray(v) ? v : [v]
  )

  const labelW = s.showStringLabels && tuning.length > 0 ? s.stringLabelSize + s.stringLabelGap + 2 : 0
  const indicatorW = s.indicatorZoneSize
  const nutW = showNut ? s.nutWidth : 0

  const padLeft  = p + 16 + indicatorW + (!showNut ? s.fretLabelSize + 6 : 0)
  const padRight = s.dotRadius + labelW + 16 + p
  const padTop    = s.chordNameY + s.chordNameGapH + p
  const padBottom = 16 + s.dotRadius + p

  const gridW = numSlots * s.fretSpacing
  const gridH = (numStrings - 1) * s.stringSpacing
  const totalW = padLeft + nutW + gridW + padRight
  const totalH = padTop + gridH + padBottom

  const gridLeft = padLeft + nutW
  const stringY = (i: number) => padTop + (s.leftHanded ? i : (numStrings - 1 - i)) * s.stringSpacing
  const slotX = (slot: number) => gridLeft + slot * s.fretSpacing

  let inner = ''

  // Chord name
  inner += nameText(chord.name, gridLeft + gridW / 2, s.chordNameY + p, totalW, s)

  // String labels (right of strings)
  if (s.showStringLabels && tuning.length > 0) {
    const lx = gridLeft + gridW + s.dotRadius + s.stringLabelGap
    for (let i = 0; i < numStrings; i++) {
      if (!tuning[i]) continue
      const label = stringLabel(chord, s, i, stringArrays[i])
      inner += `<text x="${lx}" y="${stringY(i)}" text-anchor="start" dy="0.35em" font-family="${s.fontFamily}" font-size="${s.stringLabelSize}" fill="${s.stringLabelColor}">${esc(label)}</text>`
    }
  }

  // Indicators (left, per string)
  for (let i = 0; i < numStrings; i++) {
    const cy = stringY(i)
    const cx = p + 16 + indicatorW / 2
    if (chord.strings[i] === null) {
      const hs = s.indicatorSize
      inner += `<line x1="${cx-hs}" y1="${cy-hs}" x2="${cx+hs}" y2="${cy+hs}" stroke="${s.indicatorColor}" stroke-width="${s.indicatorStrokeWidth}" stroke-linecap="round"/>`
      inner += `<line x1="${cx+hs}" y1="${cy-hs}" x2="${cx-hs}" y2="${cy+hs}" stroke="${s.indicatorColor}" stroke-width="${s.indicatorStrokeWidth}" stroke-linecap="round"/>`
    } else if (stringArrays[i].includes(0)) {
      inner += `<circle cx="${cx}" cy="${cy}" r="${s.indicatorSize}" fill="none" stroke="${s.indicatorColor}" stroke-width="${s.indicatorStrokeWidth}"/>`
    }
  }

  // Nut or position line + label
  if (showNut) {
    inner += `<rect x="${padLeft}" y="${padTop - s.stringWidth / 2}" width="${s.nutWidth}" height="${gridH + s.stringWidth}" fill="${s.nutColor}"/>`
  } else {
    inner += `<line x1="${gridLeft}" y1="${padTop - 0.5}" x2="${gridLeft}" y2="${padTop + gridH + 0.5}" stroke="${s.fretColor}" stroke-width="${s.fretWidth}"/>`
    inner += `<text x="${padLeft - s.dotRadius - 4}" y="${padTop + gridH / 2}" text-anchor="end" dy="0.35em" font-family="${s.fontFamily}" font-size="${s.fretLabelSize}" fill="${s.fretLabelColor}">${esc(first)}</text>`
  }

  // Slot ticks (top and bottom edges)
  const tick = s.bowedTickSize
  for (let slot = 1; slot <= numSlots; slot++) {
    const x = slotX(slot)
    inner += `<line x1="${x}" y1="${padTop - tick}" x2="${x}" y2="${padTop}" stroke="${s.fretColor}" stroke-width="${s.fretWidth}"/>`
    inner += `<line x1="${x}" y1="${padTop + gridH}" x2="${x}" y2="${padTop + gridH + tick}" stroke="${s.fretColor}" stroke-width="${s.fretWidth}"/>`
  }

  // String lines
  for (let i = 0; i < numStrings; i++) {
    const y = stringY(i)
    inner += `<line x1="${gridLeft - 0.5}" y1="${y}" x2="${gridLeft + gridW + 0.5}" y2="${y}" stroke="${s.stringColor}" stroke-width="${s.stringWidth}"/>`
  }

  // Dots
  for (let i = 0; i < numStrings; i++) {
    for (const slot of stringArrays[i]) {
      if (slot < first || slot >= first + numSlots) continue
      const cx = slotX(slot - first + 1)
      const cy = stringY(i)
      const fill = chord.colors?.[i] ? esc(chord.colors[i]) : s.dotColor
      inner += `<circle cx="${cx}" cy="${cy}" r="${s.dotRadius}" fill="${fill}"/>`
      const text = dotText(chord, s, i, slot)
      if (text) inner += `<text x="${cx}" y="${cy}" text-anchor="middle" dy="0.35em" font-family="${s.fontFamily}" font-size="${s.fingerNumberSize}" fill="${s.dotTextColor}">${esc(text)}</text>`
    }
  }

  return svgWrap(totalW, totalH, s, chord.name, inner)
}

/**
 * Renders a bowed string instrument diagram as an SVG string.
 * Designed for violin, viola, cello, double bass (fretless, position-based).
 *
 * @param chord - Position/fingering data. See `BowedChord`.
 * @param style - Optional visual overrides. See `StyleOptions`.
 * @returns A self-contained SVG string. Inject it directly into the DOM via `innerHTML`.
 *
 * @example
 * document.getElementById('diagram').innerHTML = renderBowed({
 *   name: 'G',
 *   strings: [0, 0, 2, 3],   // G and D open, B on the A string, G on the E string
 *   tuning: ['G','D','A','E'],
 *   position: 1,
 * })
 */
export function renderBowed(chord: BowedChord, style?: StyleOptions): string {
  const s = resolveStyle(style)
  if (s.orientation === 'horizontal') return renderBowedH(chord, s)
  const p = s.diagramPadding
  const numStrings = chord.strings.length
  const { first, numSlots } = slotRange(chord)
  const position = chord.position ?? 1
  const showNut = position === 1
  const tuning = chord.tuning ?? []
  const labelsAtTop = s.stringLabelPosition === 'top'

  const stringArrays: number[][] = chord.strings.map(v =>
    v === null ? [] : Array.isArray(v) ? v : [v]
  )

  const labelH = s.showStringLabels && tuning.length > 0 ? s.stringLabelSize + s.stringLabelGap + 2 : 0
  const indicatorH = s.indicatorZoneSize
  const topBarH = showNut ? s.nutWidth : 0

  const padLeft = s.fretLabelSize + s.dotRadius + 10 + p
  const padRight = s.dotRadius + s.fretLabelGap + p
  const padTop = s.chordNameY + s.chordNameGap + (labelsAtTop ? labelH : 0) + p
  const padBottom = 16 + (labelsAtTop ? 0 : labelH + s.dotRadius + 2) + p

  const gridW = (numStrings - 1) * s.stringSpacing
  const gridH = numSlots * s.fretSpacing
  const totalW = gridW + padLeft + padRight
  const totalH = padTop + indicatorH + topBarH + gridH + padBottom

  const stringX = (i: number) => padLeft + (s.leftHanded ? numStrings - 1 - i : i) * s.stringSpacing
  const gridTop = padTop + indicatorH + topBarH
  const slotY = (slot: number) => gridTop + slot * s.fretSpacing

  let inner = ''

  // Chord name
  inner += nameText(chord.name, padLeft + gridW / 2, s.chordNameY + p, totalW, s)

  // String labels
  if (s.showStringLabels && tuning.length > 0) {
    const labelY = labelsAtTop
      ? s.chordNameY + s.chordNameGap + p + s.stringLabelSize
      : gridTop + gridH + s.dotRadius + s.stringLabelGap + s.stringLabelSize
    for (let i = 0; i < numStrings; i++) {
      if (!tuning[i]) continue
      const label = stringLabel(chord, s, i, stringArrays[i])
      inner += `<text x="${stringX(i)}" y="${labelY}" text-anchor="middle" font-family="${s.fontFamily}" font-size="${s.stringLabelSize}" fill="${s.stringLabelColor}">${esc(label)}</text>`
    }
  }

  // Indicators above nut/marker
  for (let i = 0; i < numStrings; i++) {
    const x = stringX(i)
    const cy = padTop + indicatorH / 2
    if (chord.strings[i] === null) {
      const hs = s.indicatorSize
      inner += `<line x1="${x-hs}" y1="${cy-hs}" x2="${x+hs}" y2="${cy+hs}" stroke="${s.indicatorColor}" stroke-width="${s.indicatorStrokeWidth}" stroke-linecap="round"/>`
      inner += `<line x1="${x+hs}" y1="${cy-hs}" x2="${x-hs}" y2="${cy+hs}" stroke="${s.indicatorColor}" stroke-width="${s.indicatorStrokeWidth}" stroke-linecap="round"/>`
    } else if (stringArrays[i].includes(0)) {
      inner += `<circle cx="${x}" cy="${cy}" r="${s.indicatorSize}" fill="none" stroke="${s.indicatorColor}" stroke-width="${s.indicatorStrokeWidth}"/>`
    }
  }

  // Nut (position 1) or top fret line + position label (positions > 1)
  if (showNut) {
    inner += `<rect x="${padLeft - s.stringWidth/2}" y="${padTop + indicatorH}" width="${gridW + s.stringWidth}" height="${s.nutWidth}" fill="${s.nutColor}"/>`
  } else {
    inner += `<line x1="${padLeft - 0.5}" y1="${gridTop}" x2="${padLeft + gridW + 0.5}" y2="${gridTop}" stroke="${s.fretColor}" stroke-width="${s.fretWidth}"/>`
    inner += `<text x="${padLeft - s.dotRadius - 4}" y="${slotY(1)}" text-anchor="end" dy="0.35em" font-family="${s.fontFamily}" font-size="${s.fretLabelSize}" fill="${s.fretLabelColor}">${esc(first)}</text>`
  }

  // Slot ticks — short marks at the edges only (no physical frets on bowed instruments)
  const tick = s.bowedTickSize
  for (let slot = 1; slot <= numSlots; slot++) {
    const y = slotY(slot)
    inner += `<line x1="${padLeft - tick}" y1="${y}" x2="${padLeft}" y2="${y}" stroke="${s.fretColor}" stroke-width="${s.fretWidth}"/>`
    inner += `<line x1="${padLeft + gridW}" y1="${y}" x2="${padLeft + gridW + tick}" y2="${y}" stroke="${s.fretColor}" stroke-width="${s.fretWidth}"/>`
  }

  // String lines
  for (let i = 0; i < numStrings; i++) {
    const x = stringX(i)
    inner += `<line x1="${x}" y1="${gridTop - 0.5}" x2="${x}" y2="${gridTop + gridH + 0.5}" stroke="${s.stringColor}" stroke-width="${s.stringWidth}"/>`
  }

  // Dots
  for (let i = 0; i < numStrings; i++) {
    for (const slot of stringArrays[i]) {
      if (slot < first || slot >= first + numSlots) continue
      const cx = stringX(i)
      const cy = slotY(slot - first + 1)
      const fill = chord.colors?.[i] ? esc(chord.colors[i]) : s.dotColor
      inner += `<circle cx="${cx}" cy="${cy}" r="${s.dotRadius}" fill="${fill}"/>`
      const text = dotText(chord, s, i, slot)
      if (text) inner += `<text x="${cx}" y="${cy}" text-anchor="middle" dy="0.35em" font-family="${s.fontFamily}" font-size="${s.fingerNumberSize}" fill="${s.dotTextColor}">${esc(text)}</text>`
    }
  }

  return svgWrap(totalW, totalH, s, chord.name, inner)
}
