import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { renderFretboard, renderPiano, renderBowed, renderHexGrid, hexGrid } from '../../src/index'
import type { FretboardChord, StyleOptions } from '../../src/index'
import { degreeLabel, spelledDegree, semitone, noteAtFret } from '../../src/utils'

const GUITAR = ['E', 'A', 'D', 'G', 'B', 'E']

type Circle = { x: number; y: number; r: number; fill: string }
const circles = (svg: string): Circle[] =>
  [...svg.matchAll(/<circle cx="([-\d.]+)" cy="([-\d.]+)" r="([\d.]+)" fill="([^"]+)"/g)].map(m => ({ x: +m[1], y: +m[2], r: +m[3], fill: m[4] }))
const dots = (svg: string) => circles(svg).filter(c => c.fill !== 'none')
const rings = (svg: string) => circles(svg).filter(c => c.fill === 'none')
const crosses = (svg: string) => (svg.match(/stroke-linecap="round"/g) ?? []).length / 2
const texts = (svg: string) => [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(m => m[1])
const size = (svg: string) => { const m = svg.match(/viewBox="[-\d.]+ [-\d.]+ ([\d.]+) ([\d.]+)"/)!; return { w: +m[1], h: +m[2] } }
const inside = (svg: string) => { const { w, h } = size(svg); return dots(svg).every(d => d.x >= 0 && d.x <= w && d.y >= 0 && d.y <= h) }
const bare: StyleOptions = { showStringLabels: false }

describe('every note is drawn', () => {
  it('a chord far from the nut starts at its lowest fret', () => {
    const svg = renderFretboard({ name: '', frets: [-1, 7, 9, 9, 9, 7] }, bare)
    expect(dots(svg)).toHaveLength(5)
    expect(texts(svg)).toContain('7')
  })

  it('a wide one gets more frets, unless their number is given', () => {
    const scale: FretboardChord = { name: '', frets: [[0, 1, 3, 5, 7, 8, 10, 12]], baseFret: 1 }
    expect(dots(renderFretboard(scale))).toHaveLength(7)
    expect(dots(renderFretboard(scale, { numFrets: 5 }))).toHaveLength(3)
    expect(size(renderFretboard({ name: '', frets: [3] })).h).toBe(size(renderFretboard({ name: '', frets: [5] })).h)
  })

  it('an undefined option counts as not given', () => {
    const chord = { name: 'x', frets: [1, 2] }
    expect(renderFretboard(chord, { numFrets: undefined, dotColor: undefined })).toBe(renderFretboard(chord))
  })

  it('open strings of a scale are drawn by default, in both orientations', () => {
    for (const orientation of ['vertical', 'horizontal'] as const) {
      const svg = renderFretboard({ name: '', frets: [[0, 2], [0, 3]] }, { orientation })
      expect(rings(svg)).toHaveLength(2)
      expect(dots(svg)).toHaveLength(2)
    }
  })

  it('the piano widens to its notes, by whole octaves', () => {
    const svg = renderPiano({ name: '', keys: ['C4', 'E4', 'G4', 'B4', 'D5'] })
    expect(dots(svg)).toHaveLength(5)
    expect(inside(svg)).toBe(true)
    expect(svg.match(/data-note/g)).toHaveLength(36)
    expect(renderPiano({ name: '', keys: ['C4'] }).match(/data-note/g)).toHaveLength(24)
    expect(renderPiano({ name: '', keys: ['A1'] })).toContain('data-note="C1"')
  })

  it('with a range, a key outside has no dot and no loose label', () => {
    const svg = renderPiano({ name: '', keys: ['C4', 'D5'], range: { from: 'C4', to: 'B4' } })
    expect(dots(svg)).toHaveLength(1)
    expect(texts(svg).filter(Boolean)).toEqual(['C'])
  })

  it('a range that stops on a black key ends on the white one beside it', () => {
    const at = (from: string, to: string) => renderPiano({ name: '', keys: [], range: { from, to } })
    expect(at('C#4', 'F#4')).toBe(at('C4', 'G4'))
    expect(at('G4', 'C4')).toBe(at('C4', 'G4'))
  })
})

describe('lit piano keys', () => {
  const chord = { name: '', keys: ['C4', 'C#4'], colors: ['#ffee00', '#113355'], fingers: [1, 2] }
  const fillOf = (svg: string, note: string) => svg.match(new RegExp(`data-note="${note}"[^>]* fill="([^"]+)"`))![1]
  const textFills = (svg: string) => [...svg.matchAll(/<text[^>]* dy="0.35em"[^>]* fill="([^"]+)">/g)].map(m => m[1])

  it('a dot by default, the key untouched', () => {
    const svg = renderPiano(chord)
    expect(svg).toBe(renderPiano(chord, { pianoHighlight: 'dot' }))
    expect([fillOf(svg, 'C4'), fillOf(svg, 'C#4'), dots(svg).length]).toEqual(['#ffffff', '#222222', 2])
  })

  it('the whole key in its color, without a dot, its text in what reads best', () => {
    const svg = renderPiano(chord, { pianoHighlight: 'key' })
    expect([fillOf(svg, 'C4'), fillOf(svg, 'C#4'), fillOf(svg, 'D4'), dots(svg).length]).toEqual(['#ffee00', '#113355', '#ffffff', 0])
    expect(textFills(svg)).toEqual(['#000000', '#ffffff'])
  })

  it('both: the dot is seen on the key', () => {
    const svg = renderPiano(chord, { pianoHighlight: 'both' })
    expect([fillOf(svg, 'C4'), fillOf(svg, 'C#4')]).toEqual(['#ffee00', '#113355'])
    expect(dots(svg).map(d => d.fill)).toEqual(['#000000', '#ffffff'])
    expect(textFills(svg)).toEqual(['#ffee00', '#113355'])
  })

  it('key by key: some lit, the rest with their dot', () => {
    const svg = renderPiano({ ...chord, highlights: ['key', null] })
    expect([fillOf(svg, 'C4'), fillOf(svg, 'C#4'), dots(svg).length]).toEqual(['#ffee00', '#222222', 1])
  })

  it('a color not written in hex keeps the text color of the dots', () => {
    expect(textFills(renderPiano({ ...chord, colors: ['tomato', 'hsl(9 9% 9%)'] }, { pianoHighlight: 'key', dotTextColor: '#abcdef' }))).toEqual(['#abcdef', '#abcdef'])
  })
})

describe('banjo: a string that starts at a peg', () => {
  const banjo = (first: number | number[], style?: StyleOptions, more = {}) =>
    renderFretboard({ name: '', frets: [first, -1, -1, -1, -1], stringOffset: [5, 0, 0, 0, 0], tuning: ['G', 'D', 'G', 'B', 'D'], ...more }, { ...bare, ...style })

  it('open at the peg, muted with a cross, and nothing above the peg', () => {
    expect([rings(banjo(5)).length, crosses(banjo(5))]).toEqual([1, 4])
    expect([rings(banjo(-1)).length, crosses(banjo(-1))]).toEqual([0, 5])
    expect(dots(banjo([2, 4, 5, 7]))).toHaveLength(1)
  })

  it('its notes count from the peg: fret 7 is A, a second above G', () => {
    expect(texts(banjo(7, { showNoteNames: true, numFrets: 8 })).filter(Boolean)).toEqual(['A'])
    expect(texts(banjo(7, { showDegrees: true, numFrets: 8 }, { root: 'G' })).filter(Boolean)).toEqual(['2'])
    expect(texts(banjo(5, { showDegrees: true, showStringLabels: true }, { root: 'G' })).filter(Boolean)).toEqual(['R'])
  })
})

describe('bowed strings', () => {
  const VIOLIN = ['G', 'D', 'A', 'E']

  it('slots count from the open string, whatever the position', () => {
    const svg = renderBowed({ name: '', strings: [7, 7, 9, 5], position: 5, tuning: VIOLIN })
    expect(dots(svg)).toHaveLength(4)
    expect(inside(svg)).toBe(true)
    expect(texts(svg)).toContain('5')
    expect(dots(renderBowed({ name: '', strings: [0, 9, 7, 8], position: 7 }))).toHaveLength(3)
  })

  it('notes below the position are drawn too', () => {
    const svg = renderBowed({ name: '', strings: [3, 2, 1, null], position: 3 })
    expect(dots(svg)).toHaveLength(3)
    expect(inside(svg)).toBe(true)
  })

  it('leftHanded mirrors the strings in both orientations', () => {
    for (const orientation of ['vertical', 'horizontal'] as const) {
      const at = (leftHanded: boolean) => dots(renderBowed({ name: '', strings: [1, null, null, null] }, { orientation, leftHanded }))[0]
      expect(at(true)).not.toEqual(at(false))
    }
  })

  it('names its notes, with flats if asked', () => {
    expect(texts(renderBowed({ name: '', strings: [3, null, null, null], tuning: VIOLIN }, { ...bare, showNoteNames: true, preferFlats: true }))).toContain('Bb')
  })
})

describe('note names', () => {
  it('a tuning may carry octaves and real accidentals', () => {
    expect([semitone('E2'), semitone('B♭'), semitone('F♯-1'), semitone('H'), semitone('')]).toEqual([4, 10, 6, null, null])
    expect(texts(renderFretboard({ name: '', frets: [3, 2], tuning: ['E2', 'A♭2'] }, { ...bare, showNoteNames: true })).filter(Boolean)).toEqual(['G', 'A#'])
  })

  it('an unknown name gives no label instead of a wrong one', () => {
    expect(noteAtFret('H', 3)).toBe('')
    expect(degreeLabel('H', 'C')).toBe('')
    expect(texts(renderFretboard({ name: '', frets: [3], tuning: ['H'], root: 'C' }, { ...bare, showDegrees: true })).filter(Boolean)).toEqual([])
  })

  it('flats reach the string labels', () => {
    const style: StyleOptions = { stringLabelMode: 'notes', preferFlats: true }
    expect(texts(renderFretboard({ name: '', frets: [1], tuning: ['A'] }, style))).toContain('Bb')
    expect(texts(renderBowed({ name: '', strings: [1], tuning: ['A'] }, style))).toContain('Bb')
  })

  it('degrees follow the spelling where there is one', () => {
    const cases: [string, string, string][] = [
      ['C', 'F#4', '#4'], ['C', 'Gb4', 'b5'], ['C', 'Bbb4', 'bb7'], ['C', 'G#4', '#5'], ['C', 'D#4', '#2'], ['C', 'C5', 'R'],
      ['F#', 'E#4', '7'], ['F#', 'F4', '7'], ['Bb', 'A4', '7'], ['B', 'C4', 'b2'], ['Cb', 'Bbb3', 'b7'], ['E', 'Ab4', '3'],
    ]
    for (const [root, note, degree] of cases) expect([root, note, spelledDegree(root, note)]).toEqual([root, note, degree])
    expect(texts(renderPiano({ name: '', keys: ['F#4'], root: 'C' }, { showDegrees: true }))).toContain('#4')
  })
})

describe('what the caller writes is only text', () => {
  const evil = '"><img src=x onerror=alert(1)>&\''
  it('names, labels, colours and style never leave their place', () => {
    const style = { dotColor: evil, fontFamily: evil, backgroundColor: evil, stringLabelColor: evil, filterStyle: 'shadow', shadowColor: evil } as StyleOptions
    const all = [
      renderFretboard({ name: evil, frets: [1], tuning: [evil], colors: [evil], dotLabels: [[evil]], fingers: [evil as never] }, style),
      renderPiano({ name: evil, keys: ['C4', evil], colors: [evil], fingers: [evil as never] }, style),
      renderBowed({ name: evil, strings: [1], tuning: [evil], colors: [evil] }, style),
      renderHexGrid(hexGrid({ layout: 'wicki', width: 90, height: 90, cellSize: 20 }), { notes: { 60: { fill: evil, text: evil, stroke: evil, label: evil } } }, style),
    ]
    for (const svg of all) {
      expect(svg).not.toContain('<img')
      expect(svg.replace(/<[^<>]*>/g, '')).not.toMatch(/[<>]/)   // every tag closes
    }
    expect(all[0]).toContain('&amp;&#39;')
  })
})

describe('the drawing as a whole', () => {
  it('each filter has its own id, and the same one always the same', () => {
    const id = (style: StyleOptions) => renderFretboard({ name: '', frets: [1] }, style).match(/<filter id="([^"]+)"/)![1]
    expect(id({ filterStyle: 'shadow' })).not.toBe(id({ filterStyle: 'glow' }))
    expect(id({ filterStyle: 'glow' })).not.toBe(id({ filterStyle: 'glow', glowBlur: 4 }))
    expect(id({ filterStyle: 'glow' })).toBe(id({ filterStyle: 'glow' }))
  })

  it('a barre outside the frets drawn is left out', () => {
    const bars = (fret: number) => renderFretboard({ name: '', frets: [5, 5, 5], baseFret: 5, barres: [{ fret, startString: 1, endString: 3 }] }).match(/<rect[^>]*rx="9"/g)?.length ?? 0
    expect([bars(1), bars(5), bars(12)]).toEqual([0, 1, 0])
  })

  it('a long name is written smaller; a short one is not touched', () => {
    const fontSize = (name: string) => Number(renderFretboard({ name, frets: [1, 1, 1, 1] }).match(/font-size="([\d.]+)" font-weight="bold"/)![1])
    expect(fontSize('Cmaj7')).toBe(17)
    expect(fontSize('C# harmonic minor')).toBeLessThan(13)
    expect(renderFretboard({ name: 'C# harmonic minor over a very long bass note', frets: [1] })).toContain('textLength')
  })

  it('it is an image with its name; without a name it says nothing', () => {
    expect(renderPiano({ name: 'Am', keys: [] })).toContain('role="img" aria-label="Am"')
    expect(renderBowed({ name: 'Am', strings: [0] })).toContain('role="img" aria-label="Am"')
    expect(renderFretboard({ name: '', frets: [0] })).not.toContain('role=')
  })
})

describe('hex grid', () => {
  it('warns about a layout it does not know', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    hexGrid({ layout: 'jankoo', width: 90, height: 90, cellSize: 20 })
    hexGrid({ layout: 'janko', width: 90, height: 90, cellSize: 20 })
    expect(warn).toHaveBeenCalledTimes(1)
    warn.mockRestore()
  })

  it('a cell without size gives no cells, not an endless loop', () => {
    expect(hexGrid({ layout: 'janko', width: 90, height: 90, cellSize: 0 }).cells).toEqual([])
  })
})

describe('what Modus asks for', () => {
  // Its neck passes [null] for a string without notes, its own frets and labels, and no name
  it('a string without notes is left blank', () => {
    const svg = renderFretboard({ name: '', frets: [[null], [2, 7], [0]] as never, baseFret: 1, dotLabels: [[], ['B', 'E'], ['D']], tuning: ['E', 'A', 'D'] },
      { numFrets: 12, orientation: 'horizontal', chordNameSize: 0, chordNameY: 4, chordNameGapH: 4 })
    expect([dots(svg).length, rings(svg).length, crosses(svg)]).toEqual([2, 1, 0])
    expect(svg).not.toMatch(/NaN|undefined|null|Infinity/)
  })
})

describe('published files', () => {
  it('the site serves the same build as dist', () => {
    const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8')
    expect(read('docs/notae.js')).toBe(read('dist/notae.js'))
  })
})
