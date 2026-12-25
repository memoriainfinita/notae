import { FretboardChord, StyleOptions } from './types'
import { noteAtFret, degreeLabel } from './utils'
import { esc, nameText, resolveStyle, svgWrap } from './svg'

/**
 * Renders a fretboard chord or scale diagram as an SVG string.
 * Works for any fretted instrument (guitar, ukulele, bass, banjo…).
 *
 * @param chord - Chord or scale data. See `FretboardChord`.
 * @param style - Optional visual overrides. See `StyleOptions`.
 * @returns A self-contained SVG string. Inject it directly into the DOM via `innerHTML`.
 *
 * @example
 * document.getElementById('diagram').innerHTML = renderFretboard({
 *   name: 'Am',
 *   frets: [-1, 0, 2, 2, 1, 0],
 *   tuning: ['E','A','D','G','B','E'],
 * })
 */
export function renderFretboard(chord: FretboardChord, style?: StyleOptions): string {
  const s = resolveStyle(style)
  const numStrings = chord.frets.length
  const tuning = chord.tuning ?? []
  const offsets = chord.stringOffset ?? []

  const fretArrays: number[][] = chord.frets.map(f => Array.isArray(f) ? f : [f])
  const singleFret = (i: number): number | null => {
    const arr = fretArrays[i]
    return arr.length === 1 ? arr[0] : null
  }

  // What was left to notae is chosen so that every note is seen: the first fret, and how many
  const fretted = fretArrays.flatMap((arr, i) => arr.filter(f => f > 0 && f !== offsets[i]))
  const highest = Math.max(0, ...fretted)
  const baseFret = chord.baseFret ?? (highest > s.numFrets ? Math.min(...fretted) : 1)
  const numFrets = style?.numFrets ?? Math.max(s.numFrets, highest - baseFret + 1)

  const labels = s.stringLabelMode === 'notes'
    ? fretArrays.map((_, i) => noteOnString(chord, i, singleFret(i), s.preferFlats))
    : tuning

  const p = s.diagramPadding

  return s.orientation === 'horizontal'
    ? renderHorizontal(chord, s, numStrings, numFrets, baseFret, fretArrays, singleFret, labels, p)
    : renderVertical(chord, s, numStrings, numFrets, baseFret, fretArrays, singleFret, labels, p)
}

// ── Shared helpers ──────────────────────────────────────────────────────────

/** Semitones a fret sounds above its open string. A string that starts higher counts from its peg. */
function semitonesUp(chord: FretboardChord, stringIdx: number, fret: number): number {
  const offset = chord.stringOffset?.[stringIdx] ?? 0
  return fret === 0 ? 0 : fret - offset
}

function noteOnString(chord: FretboardChord, stringIdx: number, fret: number | null, preferFlats = false): string {
  const open = chord.tuning?.[stringIdx]
  return open && fret !== null && fret >= 0 ? noteAtFret(open, semitonesUp(chord, stringIdx, fret), preferFlats) : ''
}

/** Whether a string played at `fret` sounds open: at 0, or at the fret where its peg is. */
function isOpen(chord: FretboardChord, stringIdx: number, fret: number | null): boolean {
  return fret === 0 || (fret !== null && fret > 0 && fret === chord.stringOffset?.[stringIdx])
}

/** The mark of a string that is not played (×), centred on a point. */
function muteMark(s: Required<StyleOptions>, x: number, y: number): string {
  const h = s.indicatorSize
  return [[-h, h], [h, -h]].map(([a, b]) =>
    `<line x1="${x + a}" y1="${y - h}" x2="${x + b}" y2="${y + h}" stroke="${s.indicatorColor}" stroke-width="${s.indicatorStrokeWidth}" stroke-linecap="round"/>`).join('')
}

function openMark(s: Required<StyleOptions>, x: number, y: number, color = s.indicatorColor): string {
  return `<circle cx="${x}" cy="${y}" r="${s.indicatorSize}" fill="none" stroke="${color}" stroke-width="${s.indicatorStrokeWidth}"/>`
}

/** What a dot says: the caller's text, a degree, a note name or a finger number. */
function dotText(s: Required<StyleOptions>, chord: FretboardChord, stringIdx: number, dotIdx: number, fret: number): string {
  const own = ownLabel(chord, stringIdx, dotIdx)
  if (own !== null) return own
  const label = dotLabel(s, chord, stringIdx, fret)
  if (label) return label
  const frets = chord.frets[stringIdx]
  const finger = Array.isArray(frets) && frets.length > 1 ? 0 : chord.fingers?.[stringIdx] ?? 0
  return s.showFingerNumbers && finger > 0 ? String(finger) : ''
}

/** The label under a string: its degree when it sounds open and degrees are shown, or its name. */
function stringLabel(s: Required<StyleOptions>, chord: FretboardChord, stringIdx: number, fret: number | null, labels: string[]): string {
  if (s.showDegrees && chord.root && chord.tuning?.[stringIdx]) {
    return isOpen(chord, stringIdx, fret) ? degreeLabel(chord.root, chord.tuning[stringIdx]) : ''
  }
  return labels[stringIdx] ?? ''
}

function dotFill(s: Required<StyleOptions>, chord: FretboardChord, stringIdx: number, dotIdx: number): string {
  const own = chord.dotColors?.[stringIdx]?.[dotIdx] ?? chord.colors?.[stringIdx]
  return own ? esc(own) : s.dotColor
}

/** The caller's own text for a dot, or null to fall back to degrees, names or fingers. */
function ownLabel(chord: FretboardChord, stringIdx: number, dotIdx: number): string | null {
  return chord.dotLabels?.[stringIdx]?.[dotIdx] ?? null
}

/** A scale note on an open string: a `0` among several frets, drawn unless `showOpenNotes` is off. */
function openNoteFill(s: Required<StyleOptions>, chord: FretboardChord, fretArrays: number[][], stringIdx: number): string | null {
  if (!s.showOpenNotes || fretArrays[stringIdx].length < 2 || (chord.stringOffset?.[stringIdx] ?? 0) > 0) return null
  const k = fretArrays[stringIdx].indexOf(0)
  return k < 0 ? null : dotFill(s, chord, stringIdx, k)
}

function dotLabel(s: Required<StyleOptions>, chord: FretboardChord, stringIdx: number, fret: number): string {
  if (s.showDegrees && chord.root && chord.tuning?.[stringIdx]) {
    return degreeLabel(chord.root, noteOnString(chord, stringIdx, fret))
  }
  return s.showNoteNames ? noteOnString(chord, stringIdx, fret, s.preferFlats) : ''
}

// ── Vertical renderer ───────────────────────────────────────────────────────

function renderVertical(
  chord: FretboardChord, s: Required<StyleOptions>,
  numStrings: number, numFrets: number, baseFret: number,
  fretArrays: number[][], singleFret: (i: number) => number | null,
  labels: string[], p: number
): string {
  const labelH = s.showStringLabels ? s.stringLabelSize + s.stringLabelGap + 2 : 0
  const labelsAtTop = s.stringLabelPosition === 'top'
  const padLeft = s.fretLabelSize + s.dotRadius + 10 + p
  const padRight = s.dotRadius + s.fretLabelGap + p
  const padTop = s.chordNameY + s.chordNameGap + (labelsAtTop ? labelH : 0) + p
  const padBottom = 16 + (labelsAtTop ? 0 : labelH) + p
  const indicatorH = s.indicatorZoneSize
  const nutH = s.nutWidth
  const gridW = (numStrings - 1) * s.stringSpacing
  const gridH = numFrets * s.fretSpacing
  const totalW = gridW + padLeft + padRight
  const totalH = padTop + indicatorH + nutH + gridH + padBottom

  const stringX = (i: number) => {
    const idx = s.leftHanded ? (numStrings - 1 - i) : i
    return padLeft + idx * s.stringSpacing
  }
  const fretY = (f: number) => padTop + indicatorH + nutH + f * s.fretSpacing

  let inner = ''
  const gridCenterX = padLeft + gridW / 2
  inner += nameText(chord.name, gridCenterX, s.chordNameY + p, totalW, s)

  // Indicators
  const strOffsets = chord.stringOffset ?? []
  for (let i = 0; i < numStrings; i++) {
    if ((strOffsets[i] ?? 0) > 0) continue  // marked at its peg, with the string line
    const sf = singleFret(i)
    const openFill = openNoteFill(s, chord, fretArrays, i)
    const cy = padTop + indicatorH / 2
    if (openFill) inner += openMark(s, stringX(i), cy, openFill)
    else if (sf === -1) inner += muteMark(s, stringX(i), cy)
    else if (sf === 0) inner += openMark(s, stringX(i), cy)
  }

  // Helper: x extent of fret line f — only spans strings present at that depth
  const fretLineX = (f: number): [number, number] => {
    let minX = Infinity, maxX = -Infinity
    for (let i = 0; i < numStrings; i++) {
      const off = strOffsets[i] ?? 0
      const relOff = off > 0 ? off - baseFret : 0
      if (f >= relOff) { const x = stringX(i); if (x < minX) minX = x; if (x > maxX) maxX = x }
    }
    return [minX, maxX]
  }

  // Base fret label
  if (baseFret !== 1) {
    const [x1, x2] = fretLineX(0)
    inner += `<line x1="${x1-0.5}" y1="${fretY(0)}" x2="${x2+0.5}" y2="${fretY(0)}" stroke="${s.fretColor}" stroke-width="${s.fretWidth}"/>`
    inner += `<text x="${padLeft-s.dotRadius-4}" y="${fretY(0)+s.fretSpacing/2}" text-anchor="end" dy="0.35em" font-family="${s.fontFamily}" font-size="${s.fretLabelSize}" fill="${s.fretLabelColor}">${baseFret}</text>`
  }

  // Fret lines
  for (let f = 1; f <= numFrets; f++) {
    const [x1, x2] = fretLineX(f)
    inner += `<line x1="${x1-0.5}" y1="${fretY(f)}" x2="${x2+0.5}" y2="${fretY(f)}" stroke="${s.fretColor}" stroke-width="${s.fretWidth}"/>`
  }

  // String lines
  for (let i = 0; i < numStrings; i++) {
    const x = stringX(i)
    const off = strOffsets[i] ?? 0
    if (off > 0 && off >= baseFret) {
      const relOff = off - baseFret
      inner += `<line x1="${x}" y1="${fretY(relOff)}" x2="${x}" y2="${fretY(numFrets)+0.5}" stroke="${s.stringColor}" stroke-width="${s.stringWidth}"/>`
      inner += (singleFret(i) === -1 ? muteMark : openMark)(s, x, fretY(relOff) - s.fretSpacing / 2)
    } else {
      inner += `<line x1="${x}" y1="${fretY(0)-0.5}" x2="${x}" y2="${fretY(numFrets)+0.5}" stroke="${s.stringColor}" stroke-width="${s.stringWidth}"/>`
    }
  }

  // Nut — segmented to skip offset strings
  if (baseFret === 1) {
    let runStart: number | null = null
    for (let i = 0; i <= numStrings; i++) {
      const hasOffset = i < numStrings && (strOffsets[i] ?? 0) > 0
      if (!hasOffset && i < numStrings) {
        if (runStart === null) runStart = i
      } else if (runStart !== null) {
        const x1 = Math.min(stringX(runStart), stringX(i - 1)) - s.stringWidth / 2
        const x2 = Math.max(stringX(runStart), stringX(i - 1)) + s.stringWidth / 2
        inner += `<rect x="${x1}" y="${padTop+indicatorH}" width="${x2-x1}" height="${nutH}" fill="${s.nutColor}"/>`
        runStart = null
      }
    }
  }

  // String labels
  if (s.showStringLabels) {
    const labelY = labelsAtTop
      ? s.chordNameY + s.chordNameGap + p + s.stringLabelSize
      : fretY(numFrets) + s.stringLabelGap + s.stringLabelSize
    for (let i = 0; i < numStrings; i++) {
      const label = stringLabel(s, chord, i, singleFret(i), labels)
      if (!label) continue
      const x = stringX(i)
      inner += `<text x="${x}" y="${labelY}" text-anchor="middle" font-family="${s.fontFamily}" font-size="${s.stringLabelSize}" fill="${s.stringLabelColor}">${esc(label)}</text>`
    }
  }

  // Barres
  if (chord.barres) {
    for (const barre of chord.barres) {
      let start = barre.startString - 1, end = barre.endString - 1
      while (start <= end && singleFret(start) === -1) start++
      while (end >= start && singleFret(end) === -1) end--
      if (start >= end) continue
      const relativeFret = barre.fret - baseFret + 1
      if (relativeFret < 1 || relativeFret > numFrets) continue
      const cx = stringX(start), cxEnd = stringX(end)
      const cy = fretY(relativeFret - 1) + s.fretSpacing / 2
      const r = s.dotRadius
      const x1 = Math.min(cx, cxEnd), x2 = Math.max(cx, cxEnd)
      inner += `<rect x="${x1-r}" y="${cy-r}" width="${x2-x1+r*2}" height="${r*2}" rx="${r}" fill="${s.barreColor}"/>`
    }
  }

  // Dots
  for (let i = 0; i < numStrings; i++) {
    const off = strOffsets[i] ?? 0
    fretArrays[i].forEach((fret, k) => {
      if (fret <= 0) return
      if (off > 0 && fret <= off) return  // open at the peg, or above it, where there is no string
      const relativeFret = fret - baseFret + 1
      if (relativeFret < 1 || relativeFret > numFrets) return
      const cx = stringX(i)
      const cy = fretY(relativeFret - 1) + s.fretSpacing / 2
      inner += `<circle cx="${cx}" cy="${cy}" r="${s.dotRadius}" fill="${dotFill(s, chord, i, k)}"/>`
      const text = dotText(s, chord, i, k, fret)
      if (text) inner += `<text x="${cx}" y="${cy}" text-anchor="middle" dy="0.35em" font-family="${s.fontFamily}" font-size="${s.fingerNumberSize}" fill="${s.dotTextColor}">${esc(text)}</text>`
    })
  }

  return svgWrap(totalW, totalH, s, chord.name, inner)
}

// ── Horizontal renderer ─────────────────────────────────────────────────────

function renderHorizontal(
  chord: FretboardChord, s: Required<StyleOptions>,
  numStrings: number, numFrets: number, baseFret: number,
  fretArrays: number[][], singleFret: (i: number) => number | null,
  labels: string[], p: number
): string {
  const labelW = s.showStringLabels ? s.stringLabelSize + s.stringLabelGap + 2 : 0
  const labelsAtTop = s.stringLabelPosition === 'top'
  const indicatorW = s.indicatorZoneSize
  const nutW = s.nutWidth
  const padLeft = (labelsAtTop ? labelW : 0) + 16 + p
  const padRight = (labelsAtTop ? 0 : labelW) + 16 + p
  const padTop = s.chordNameY + s.chordNameGapH + p
  const fretLabelH = s.dotRadius + s.fretLabelSize + s.fretLabelGapH  // always reserved
  const padBottom = 16 + fretLabelH + p
  const gridW = numFrets * s.fretSpacing
  const gridH = (numStrings - 1) * s.stringSpacing
  const totalW = padLeft + indicatorW + nutW + gridW + padRight
  const totalH = padTop + gridH + padBottom

  const stringY = (i: number) => {
    const idx = s.leftHanded ? i : (numStrings - 1 - i)
    return padTop + idx * s.stringSpacing
  }
  const fretX = (f: number) => padLeft + indicatorW + nutW + f * s.fretSpacing

  let inner = ''
  inner += nameText(chord.name, totalW / 2, s.chordNameY + p, totalW, s)

  // Indicators (left of nut)
  const strOffsetsH = chord.stringOffset ?? []
  for (let i = 0; i < numStrings; i++) {
    if ((strOffsetsH[i] ?? 0) > 0) continue
    const sf = singleFret(i)
    const openFill = openNoteFill(s, chord, fretArrays, i)
    const cx = padLeft + indicatorW / 2
    if (openFill) inner += openMark(s, cx, stringY(i), openFill)
    else if (sf === -1) inner += muteMark(s, cx, stringY(i))
    else if (sf === 0) inner += openMark(s, cx, stringY(i))
  }

  // Helper: y extent of vertical fret line f — only spans strings present at that depth
  const fretLineY = (f: number): [number, number] => {
    let minY = Infinity, maxY = -Infinity
    for (let i = 0; i < numStrings; i++) {
      const off = strOffsetsH[i] ?? 0
      const relOff = off > 0 ? off - baseFret : 0
      if (f >= relOff) { const y = stringY(i); if (y < minY) minY = y; if (y > maxY) maxY = y }
    }
    return [minY, maxY]
  }

  // Base fret label (no nut case)
  if (baseFret !== 1) {
    const [y1, y2] = fretLineY(0)
    inner += `<line x1="${fretX(0)}" y1="${y1-0.5}" x2="${fretX(0)}" y2="${y2+0.5}" stroke="${s.fretColor}" stroke-width="${s.fretWidth}"/>`
    inner += `<text x="${fretX(0)+s.fretSpacing/2}" y="${y2+s.dotRadius+s.fretLabelSize+4}" text-anchor="middle" font-family="${s.fontFamily}" font-size="${s.fretLabelSize}" fill="${s.fretLabelColor}">${baseFret}</text>`
  }

  // Fret lines (vertical)
  for (let f = 1; f <= numFrets; f++) {
    const [y1, y2] = fretLineY(f)
    inner += `<line x1="${fretX(f)}" y1="${y1-0.5}" x2="${fretX(f)}" y2="${y2+0.5}" stroke="${s.fretColor}" stroke-width="${s.fretWidth}"/>`
  }

  // String lines (horizontal)
  for (let i = 0; i < numStrings; i++) {
    const y = stringY(i)
    const off = strOffsetsH[i] ?? 0
    if (off > 0 && off >= baseFret) {
      const relOff = off - baseFret
      inner += `<line x1="${fretX(relOff)}" y1="${y}" x2="${fretX(numFrets)+0.5}" y2="${y}" stroke="${s.stringColor}" stroke-width="${s.stringWidth}"/>`
      inner += (singleFret(i) === -1 ? muteMark : openMark)(s, fretX(relOff) - s.fretSpacing / 2, y)
    } else {
      inner += `<line x1="${fretX(0)-0.5}" y1="${y}" x2="${fretX(numFrets)+0.5}" y2="${y}" stroke="${s.stringColor}" stroke-width="${s.stringWidth}"/>`
    }
  }

  // Nut — segmented to skip offset strings
  if (baseFret === 1) {
    let runStart: number | null = null
    for (let i = 0; i <= numStrings; i++) {
      const hasOffset = i < numStrings && (strOffsetsH[i] ?? 0) > 0
      if (!hasOffset && i < numStrings) {
        if (runStart === null) runStart = i
      } else if (runStart !== null) {
        const y1 = Math.min(stringY(runStart), stringY(i - 1)) - s.stringWidth / 2
        const y2 = Math.max(stringY(runStart), stringY(i - 1)) + s.stringWidth / 2
        inner += `<rect x="${padLeft+indicatorW}" y="${y1}" width="${nutW}" height="${y2-y1}" fill="${s.nutColor}"/>`
        runStart = null
      }
    }
  }

  // String labels
  if (s.showStringLabels) {
    const labelX = labelsAtTop ? p + labelW - 4 : fretX(numFrets) + s.stringLabelGap
    const anchor = labelsAtTop ? 'end' : 'start'
    for (let i = 0; i < numStrings; i++) {
      const label = stringLabel(s, chord, i, singleFret(i), labels)
      if (!label) continue
      inner += `<text x="${labelX}" y="${stringY(i)}" dy="0.35em" text-anchor="${anchor}" font-family="${s.fontFamily}" font-size="${s.stringLabelSize}" fill="${s.stringLabelColor}">${esc(label)}</text>`
    }
  }

  // Barres (vertical rounded rect spanning strings)
  if (chord.barres) {
    for (const barre of chord.barres) {
      let start = barre.startString - 1, end = barre.endString - 1
      while (start <= end && singleFret(start) === -1) start++
      while (end >= start && singleFret(end) === -1) end--
      if (start >= end) continue
      const relativeFret = barre.fret - baseFret + 1
      if (relativeFret < 1 || relativeFret > numFrets) continue
      const cy = stringY(start), cyEnd = stringY(end)
      const cx = fretX(relativeFret - 1) + s.fretSpacing / 2
      const r = s.dotRadius
      const y1 = Math.min(cy, cyEnd), y2 = Math.max(cy, cyEnd)
      inner += `<rect x="${cx-r}" y="${y1-r}" width="${r*2}" height="${y2-y1+r*2}" rx="${r}" fill="${s.barreColor}"/>`
    }
  }

  // Dots
  for (let i = 0; i < numStrings; i++) {
    const offH = strOffsetsH[i] ?? 0
    fretArrays[i].forEach((fret, k) => {
      if (fret <= 0) return
      if (offH > 0 && fret <= offH) return
      const relativeFret = fret - baseFret + 1
      if (relativeFret < 1 || relativeFret > numFrets) return
      const cy = stringY(i)
      const cx = fretX(relativeFret - 1) + s.fretSpacing / 2
      inner += `<circle cx="${cx}" cy="${cy}" r="${s.dotRadius}" fill="${dotFill(s, chord, i, k)}"/>`
      const text = dotText(s, chord, i, k, fret)
      if (text) inner += `<text x="${cx}" y="${cy}" text-anchor="middle" dy="0.35em" font-family="${s.fontFamily}" font-size="${s.fingerNumberSize}" fill="${s.dotTextColor}">${esc(text)}</text>`
    })
  }

  return svgWrap(totalW, totalH, s, chord.name, inner)
}
