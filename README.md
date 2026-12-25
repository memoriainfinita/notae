# notae

[![jsDelivr](https://img.shields.io/badge/CDN-jsDelivr-orange)](https://cdn.jsdelivr.net/gh/memoriainfinita/notae@v0.3.0/dist/notae.js)
[![Live demo](https://img.shields.io/badge/demo-GitHub%20Pages-blue)](https://memoriainfinita.github.io/notae/)
[![License](https://img.shields.io/badge/license-GPL--3.0-blue)](LICENSE)

SVG chord and scale diagram renderer for fretted, keyboard, and bowed instruments, and for isomorphic hex grids.
Zero runtime dependencies. 24 kb compiled bundle.

**[Live demo](https://memoriainfinita.github.io/notae/)** · **[Playground](https://memoriainfinita.github.io/notae/playground.html)**

![Diagrams rendered by notae: barre and scale shapes on fretboards, banjo, bass and 7-string, chords and scales on piano, positions on bowed strings, and hex grids](docs/notae-demo.png)

---

## What it does

notae renders publication-quality SVG diagrams directly from a chord or scale description.
No canvas, no DOM manipulation, no dependencies — just a function that returns an SVG string.

Names, labels and colours are escaped, so the string is safe to put in the page with `innerHTML` whatever they hold. A diagram with a name is an image called by it for screen readers.

```javascript
// Guitar — barre chord with finger numbers
Notae.renderFretboard({
  name: 'F major',
  frets: [1, 3, 3, 2, 1, 1],
  fingers: [1, 3, 4, 2, 1, 1],
  barres: [{ fret: 1, startString: 1, endString: 6 }],
  tuning: ['E', 'A', 'D', 'G', 'B', 'E'],
})

// Banjo — drone string offset, scale with multiple notes per string
Notae.renderFretboard({
  name: 'G major',
  frets: [[5, 7], [0, 2, 4, 5], [0, 2, 4, 5], [0, 1, 3, 5], [0, 2, 4]],
  tuning: ['G', 'D', 'G', 'B', 'D'],
  stringOffset: [5, 0, 0, 0, 0],
  root: 'G',
}, { numFrets: 7 })

// Piano — chord with per-key colors
Notae.renderPiano({
  name: 'G major',
  keys: ['G3', 'B3', 'D4'],
  colors: ['#cc2244', '#5aaa5a', '#4466cc'],
  root: 'G',
})

// Violin — G major scale, 1st position
Notae.renderBowed({
  name: 'G major',
  strings: [[0, 2, 4, 5], [0, 2, 4, 5], [0, 2, 3, 5], [0, 2, 3, 5]],
  numSlots: 5,
  tuning: ['G', 'D', 'A', 'E'],
  position: 1,
  root: 'G',
})
```

---

## Installation

**Browser — CDN (jsDelivr)**
```html
<script src="https://cdn.jsdelivr.net/gh/memoriainfinita/notae@v0.3.0/dist/notae.js"></script>
```

Pin a version, as above. `@master` changes with every push, and browsers may keep the old file for a week.

**Build from source**
```bash
pnpm install
pnpm run build:lib   # src/index.ts → dist/notae.js (IIFE, global Notae), copied to docs/
pnpm run dev         # watch mode for the demo
```

---

## Renderers

### Fretboard

Any fretted instrument: guitar, bass, ukulele, banjo, mandolin.

![Fretboard examples: barre chord with finger numbers, per-dot colors, horizontal scale position, high position with baseFret, banjo drone string, 4-string bass and 7-string guitar](docs/notae-fretboard.png)

```typescript
renderFretboard(chord: FretboardChord, style?: StyleOptions): string
```

```typescript
// Barre chord with finger numbers
renderFretboard({
  name: 'F major',
  frets: [1, 3, 3, 2, 1, 1],
  fingers: [1, 3, 4, 2, 1, 1],
  barres: [{ fret: 1, startString: 1, endString: 6 }],
  tuning: ['E', 'A', 'D', 'G', 'B', 'E'],
  root: 'F',
})

// Scale position with per-dot colors (root · third · fifth)
renderFretboard({
  name: 'G major',
  frets: [3, 2, 0, 0, 0, 3],
  tuning: ['E', 'A', 'D', 'G', 'B', 'E'],
  root: 'G',
  colors: ['#cc2244', '#4466cc', null, null, '#4466cc', '#cc2244'],
})

// Scale — multiple notes per string
renderFretboard({
  name: 'Am pentatonic',
  frets: [[5, 8], [5, 7], [5, 7], [5, 7], [5, 8], [5, 8]],
  tuning: ['E', 'A', 'D', 'G', 'B', 'E'],
  baseFret: 5,
  root: 'A',
}, { numFrets: 4, orientation: 'horizontal' })

// Banjo — drone string with offset
renderFretboard({
  name: 'G',
  frets: [5, 0, 0, 0, 0],
  tuning: ['G', 'D', 'G', 'B', 'D'],
  stringOffset: [5, 0, 0, 0, 0],
  root: 'G',
})
```

**`FretboardChord`**

| Field | Type | Description |
|-------|------|-------------|
| `name` | `string` | Chord or scale name (shown above diagram) |
| `frets` | `(number \| number[])[]` | Fret per string; -1 = muted, 0 = open. Array for multiple notes (scales). |
| `fingers?` | `number[]` | Finger number per string (0 = none) |
| `barres?` | `{ fret, startString, endString }[]` | Barre indicators. Strings are 1-indexed from low. |
| `tuning?` | `string[]` | Open-string names, used as labels and to name the notes. An octave (`E2`) is allowed |
| `baseFret?` | `number` | First fret shown — triggers fret label. Without it, 1, or the lowest fretted note when the chord does not fit from the nut |
| `stringOffset?` | `number[]` | Fret where each string starts (banjo drone). Its frets count from the nut: the string is open at its own offset |
| `root?` | `string` | Root note — enables `showDegrees` |
| `colors?` | `(string \| null)[]` | Per-string dot color override |
| `dotColors?` | `(string \| null)[][]` | Per-dot color, parallel to each string's frets; wins over `colors` |
| `dotLabels?` | `(string \| null)[][]` | Per-dot text, parallel to each string's frets; wins over degrees, names and fingers (`''` = none) |

Without `numFrets` in the style, the diagram has 5 frets, or as many as the notes need. With it, frets beyond are not drawn.

---

### Piano

![Piano examples: chord with finger numbers, a scale over two octaves with note labels, per-key colors with degrees, and whole keys lit](docs/notae-piano.png)

```typescript
renderPiano(chord: PianoChord, style?: StyleOptions): string
```

```typescript
// Chord with finger numbers
renderPiano({
  name: 'Cmaj7',
  keys: ['C4', 'E4', 'G4', 'B4'],
  fingers: [1, 2, 3, 5],
  root: 'C',
})

// Scale over 2 octaves
renderPiano({
  name: 'Am blues',
  keys: ['A3', 'C4', 'D4', 'Eb4', 'E4', 'G4', 'A4', 'C5', 'D5', 'Eb5', 'E5', 'G5'],
  root: 'A',
  range: { from: 'A3', to: 'G5' },
})

// Per-key colors with scale degrees
renderPiano({
  name: 'F# harmonic minor',
  keys: ['F#3', 'G#3', 'A3', 'B3', 'C#4', 'D4', 'E#4', 'F#4'],
  colors: ['#cc2244', null, '#4466cc', null, '#5aaa5a', null, null, '#cc2244'],
  root: 'F#',
}, { showDegrees: true })
```

**`PianoChord`**

| Field | Type | Description |
|-------|------|-------------|
| `name` | `string` | Chord or scale name |
| `keys` | `string[]` | Active keys, e.g. `'C4'`, `'Bb3'`, `'F#5'` |
| `fingers?` | `number[]` | Finger number per key |
| `root?` | `string` | Root note — enables `showDegrees` |
| `range?` | `{ from: string, to: string }` | Visible range of the keyboard; keys outside are not drawn. Without it, C3–B4 and as many octaves more as the keys need |
| `colors?` | `(string \| null)[]` | Per-key color override |
| `highlights?` | `('dot' \| 'key' \| 'both' \| null)[]` | How each key is marked; wins over `pianoHighlight` |

An active key carries a dot. With `pianoHighlight: 'key'` in the style the whole key takes its color instead, and its finger or degree is written in black or white, whichever reads better; with `'both'` the dot stays, in that same contrast.

With `showDegrees`, degrees follow the spelling: over C, `F#` is #4 and `Gb` is b5.

Every key `<rect>` carries `data-note` (e.g. `data-note="C#4"`, sharp spelling), so a host can attach click handlers without depending on render order.

---

### Bowed strings

Violin, viola, cello — slot-based (semitones from open string).

![Bowed strings examples: G major scale on violin, a position chord in horizontal layout, and cello in first position](docs/notae-bowed.png)

```typescript
renderBowed(chord: BowedChord, style?: StyleOptions): string
```

```typescript
// G major scale, violin, 1st position
renderBowed({
  name: 'G major',
  strings: [[0, 2, 4, 5], [0, 2, 4, 5], [0, 2, 3, 5], [0, 2, 3, 5]],
  numSlots: 5,
  tuning: ['G', 'D', 'A', 'E'],
  position: 1,
  root: 'G',
})

// Position chord, horizontal layout
renderBowed({
  name: 'D',
  strings: [7, 7, 9, 5],
  fingers: [2, 2, 3, 1],
  tuning: ['G', 'D', 'A', 'E'],
  position: 5,
}, { orientation: 'horizontal' })
```

**`BowedChord`**

| Field | Type | Description |
|-------|------|-------------|
| `name` | `string` | Chord or scale name |
| `strings` | `(number \| number[] \| null)[]` | Slot per string (semitones from open). null = not played. |
| `fingers?` | `(number \| null)[]` | Finger number per string |
| `tuning?` | `string[]` | Open-string names |
| `position?` | `number` | Slot where the drawing starts, written beside it (default: 1, at the nut) |
| `numSlots?` | `number` | Number of slots to display (default: 4, or as many as the notes need) |
| `root?` | `string` | Root note — enables `showDegrees` |

---

### Isomorphic hex grid

A grid of hexagons where a chord has the same shape in every key.

![Hex grid examples: a C major triad on a harmonic table and the C major scale on a Wicki-Hayden layout](docs/notae-hexgrid.png)

```typescript
hexGrid(options: HexGridOptions): HexGrid
renderHexGrid(grid: HexGrid, chord?: HexChord, style?: StyleOptions): string
```

```typescript
// C major triad on a harmonic table, its notes joined
const grid = hexGrid({ layout: 'harmonic', width: 600, height: 400, cellSize: 24, orientation: 'columns' })
const lit = { fill: '#5aaa5a', text: '#ffffff' }
renderHexGrid(grid, { notes: { 60: lit, 64: lit, 67: lit }, links: [60, 64, 67] })
```

`hexGrid` fills `width` × `height` with whole cells and gives each its place and its MIDI note; `renderHexGrid` draws them.

**`HexGridOptions`**

| Field | Type | Description |
|-------|------|-------------|
| `layout` | `string \| { right, upRight }` | `'harmonic'`, `'wicki'`, `'gerhard'`, `'janko'`, or the semitones one step right and one step up-right |
| `width`, `height` | `number` | Area to fill (px) |
| `cellSize` | `number` | Hexagon radius, centre to corner (px) |
| `center?` | `number` | MIDI note of the centre cell (default: 60) |
| `orientation?` | `'rows' \| 'columns'` | Pointy-top rows (default), or columns: the layout turned a quarter left |

**`HexChord`**

| Field | Type | Description |
|-------|------|-------------|
| `classes?` | `(HexKeyStyle \| null)[]` | Style by pitch class, 0 = C |
| `notes?` | `Record<number, HexKeyStyle>` | Style by MIDI note; wins over `classes` |
| `links?` | `number[]` | MIDI notes joined by a line where they are neighbours |

`HexKeyStyle` is `{ fill?, text?, stroke?, label?, bold? }`. Every cell carries `data-midi`, for the host's clicks.

---

## StyleOptions

All renderers accept an optional second argument. Every field is optional.

```typescript
renderFretboard(chord, {
  // Colors
  dotColor: '#5aaa5a',
  dotTextColor: '#ffffff',
  chordNameColor: '#000000',
  nutColor: '#333333',
  stringColor: '#aaaaaa',
  fretColor: '#cccccc',
  barreColor: '#5aaa5a',

  // Sizes
  dotRadius: 9,
  stringSpacing: 19,
  fretSpacing: 23,
  numFrets: 5,                // omit it to get as many as the notes need
  nutWidth: 4,

  // Layout
  orientation: 'vertical',    // 'vertical' | 'horizontal'
  leftHanded: false,
  showFingerNumbers: true,
  showOpenNotes: true,        // fretboard: a 0 among a string's frets drawn as the open ring
  showDegrees: false,         // requires chord.root
  showNoteNames: false,       // fretboard and bowed: note name on each dot (showDegrees wins)
  preferFlats: false,         // spell note names with flats (Bb, not A#)
  showStringLabels: true,
  stringLabelMode: 'tuning',  // 'tuning' | 'notes'

  // String / note labels
  stringLabelGap: 4,          // gap between nut/fret and label text (px)
  pianoNoteLabelGap: 4,       // gap between piano keys and note label text (px)
  bowedTickSize: 5,           // length of slot tick marks on bowed diagrams (px)
  fretLabelGapH: 8,           // bottom padding reserve for fret label in horizontal orientation (px)

  // Filter effects
  filterStyle: 'clean',       // 'clean' | 'shadow' | 'glow'
  shadowColor: '#000000',
  shadowX: 2, shadowY: 3, shadowBlur: 2, shadowOpacity: 0.25,
  glowColor: '#5aaa5a', glowBlur: 2.5, glowOpacity: 0.8,

  // Piano
  activeKeyColor: '#5aaa5a',
  pianoHighlight: 'dot',      // 'dot' | 'key' (the whole key lit) | 'both'

  // Hex grid
  hexCellColor: '#e8e8e8',
  hexTextColor: '#555555',
  hexGap: 3,
  hexLabelSize: 0,            // 0 = from the cell size
  hexStrokeWidth: 1.5,
  hexLinkColor: '#333333',
  hexLinkWidth: 0,            // 0 = from the cell size

  // Box
  backgroundColor: 'transparent',
  borderColor: 'transparent',
  borderWidth: 0,
  borderRadius: 0,
  diagramPadding: 0,
})
```

Full list of defaults in [`src/types.ts`](src/types.ts).

---

## Integration with UMT

notae pairs with [UMT](https://github.com/memoriainfinita/UMT) for music theory computation.
UMT generates the note data; notae renders the diagram.

```html
<script src="https://cdn.jsdelivr.net/gh/memoriainfinita/notae@v0.3.0/dist/notae.js"></script>
<script src="https://cdn.jsdelivr.net/gh/memoriainfinita/UMT@v0.5.0/dist/umt.js"></script>
<script>
  // Chord → piano
  const chord = UMT.parseChordSymbol('Cmaj9');
  const keys = chord.getNotes().map(n => n.name);
  document.getElementById('piano').innerHTML = Notae.renderPiano({ name: 'Cmaj9', keys });

  // Chord → fretboard voicings
  const voicings = UMT.getFretboardVoicings(chord, UMT.GUITAR_STANDARD);
  document.getElementById('fret').innerHTML = Notae.renderFretboard({ name: 'Cmaj9', ...voicings[0] });

  // Scale → fretboard positions
  const scale = UMT.parseScaleSymbol('D dorian');
  const boxes = UMT.getFretboardScalePositions(scale, UMT.GUITAR_STANDARD);
  boxes.slice(0, 5).forEach((box, i) => {
    document.getElementById('box-' + i).innerHTML = Notae.renderFretboard(
      { name: 'D dorian', ...box }
    );
  });
</script>
```

---

## Tests

```bash
pnpm test   # the renderers, with vitest
PLAYWRIGHT=file:///path/to/playwright/index.mjs node --test tests/site.test.mjs    # the site, in Firefox; BROWSER=chrome for Chrome
```

---

## License

GPL-3.0. See `LICENSE`.

## Credits

Developed by [@memoriainfinita](https://github.com/memoriainfinita) with the assistance of Claude (Anthropic): Opus 4.8, Sonnet 4.6 and Haiku 4.5.
