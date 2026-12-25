---
created: 2026-05-01
last_updated: 2026-12-25
---

# Notation Lib — State

## System

- **Stack:** TypeScript vanilla, esbuild, zero runtime deps
- **Fuentes:** `src/index.ts` (entrada pública), `src/fretboard.ts`, `src/piano.ts`, `src/bowed.ts`, `src/hexgrid.ts`, `src/types.ts`, `src/utils.ts` (nombres de nota y grados), `src/svg.ts` (escapado, estilo, filtro, marco y nombre)
- **Tests:** `pnpm test`, vitest en `tests/unit/`; `tests/site.test.mjs`, la web en Firefox y Chrome con Playwright externo
- **Build:** `pnpm run build:lib` → `dist/notae.js` (IIFE, global `Notae`, 25 kb), versionado, y su copia `docs/notae.js`; una prueba comprueba que son iguales. `pnpm run dev` (watch) / `pnpm run build` (una vez) compilan la demo local
- **Demo local:** `demo/` (`index.html` + `demo.ts`, `sandbox.html` + `sandbox.ts`), sin versionar
- **Web:** `docs/` (`index.html`, `playground.html`) en GitHub Pages desde `/docs` en `master`: https://memoriainfinita.github.io/notae/. Usa su propia copia de notae y UMT fijado por CDN
- **Package manager:** pnpm 11 (`packageManager` en `package.json`; `pnpm-workspace.yaml` aprueba el script de instalación de esbuild), no npm, por los ataques a paquetes de npm de 2026
- **Package name:** `notae`
- **UMT repo:** `github.com/memoriainfinita/UMT`, fijado a `v0.5.0` en docs y README (CDN `UMT@v0.5.0`). Subir de versión a mano
- **Publicado:** repo público `memoriainfinita/notae`, GPL-3.0. README y portada recomiendan la última etiqueta (`v0.3.0`): al cambiar la biblioteca, etiqueta nueva y los dos textos
- **Quién la usa:** MODUS, con una copia fijada a una etiqueta (`PINS.notae` en su `scripts/vendor.mjs`; hoy `v0.3.0`). Un push aquí no la cambia: hay que subir la etiqueta allí

---

## API surface actual

### Tipos de chord
```ts
FretboardChord {
  name, frets: (number|number[])[], fingers?,
  colors?: (string|null)[],   // per-string dot color override
  dotColors?: (string|null)[][],  // per-dot color, wins over colors
  dotLabels?: (string|null)[][],  // per-dot text, wins over degrees/names/fingers
  baseFret?, barres?, tuning?, root?,
  stringOffset?: number[]     // fret where each string starts (banjo drone)
}
BowedChord {
  name, strings: (number|number[]|null)[], fingers?,
  colors?, position?, numSlots?, tuning?, root?
}
PianoChord {
  name, keys[], fingers?,
  colors?: (string|null)[],   // per-key color override
  highlights?: ('dot'|'key'|'both'|null)[],   // per-key mark, wins over pianoHighlight
  range?, root?
}
```

### Funciones exportadas
```ts
renderFretboard(chord: FretboardChord, style?: StyleOptions): string
renderPiano(chord: PianoChord, style?: StyleOptions): string
renderBowed(chord: BowedChord, style?: StyleOptions): string
hexGrid(opts: HexGridOptions): HexGrid        // celdas de una rejilla isomórfica que llena width × height
renderHexGrid(grid: HexGrid, chord?: HexChord, style?: StyleOptions): string
HEX_LAYOUTS  // harmonic, wicki, gerhard, janko
```

### Rejilla isomórfica
```ts
HexLayout { right, upRight }          // semitonos un paso a la derecha y arriba-derecha, en filas
HexGridOptions { layout: string | HexLayout, width, height, cellSize, center?, orientation?: 'rows'|'columns' }
HexChord {
  classes?: (HexKeyStyle|null)[]      // por clase de nota, 0 = C
  notes?: Record<number, HexKeyStyle> // por nota MIDI, gana a classes
  links?: number[]                    // notas MIDI unidas por línea donde son celdas vecinas
}
HexKeyStyle { fill?, text?, stroke?, label?, bold? }
```

### StyleOptions completo (todos los valores configurables por el usuario)
Ver sección Defaults validados.

---

## Patterns

- [string-numbering] En barres: `startString/endString` 1-indexed desde low E. Confirmed 2026-05.
- [piano-scaling] Todo en fracciones de wW/wH, sin Math.round. `pianoBlackKeyShift` es fracción de wW. Confirmed 2026-05.
- [note-names] Nombres de nota con cualquier número de alteraciones (`E#4`, `Cb4`, `F##4`), interpretados por `letterSemitone` en `utils.ts`; la octava es la de la letra (Cb4 = el Si bajo C4, B#3 = C4). La etiqueta conserva el nombre recibido. Confirmed 2026-10.
- [barre-clip] El renderer recorta barres si cuerdas exteriores son mudas (-1). No es responsabilidad del caller. Confirmed 2026-05.
- [todas-las-notas] Lo que el usuario no fija se elige para que se vea todo: `baseFret`, `numFrets`, `numSlots` y el rango del piano. Lo que fija se respeta, y lo de fuera no se dibuja. Confirmed 2026-12.
- [escapado] Todo texto que llega de fuera pasa por `esc()`: el estilo en `resolveStyle`, lo demás donde se escribe. Confirmed 2026-12.
- [filtro-id] El `id` del filtro sale de su contenido: los `id` son de toda la página y con uno fijo el segundo diagrama usaba el filtro del primero. Confirmed 2026-12.
- [nombre-largo] Sin DOM no se puede medir: el ancho del nombre se estima con la tabla de Arial Bold y se reduce la letra si no cabe. Confirmed 2026-12.
- [svg-nombre] `role="img"` y `aria-label` solo si hay `name`; sin él, lo nombra la página. Sin `<title>`: saldría un rótulo al pasar el ratón por un piano que se toca. Confirmed 2026-12.
- [bowed-slots] Los números de `strings` son semitonos desde la cuerda al aire; `position` es el primero que se dibuja. Confirmed 2026-12.
- [svg-text-center] Usar `dy="0.35em"` para centrar texto en círculos SVG. Confirmed 2026-05.
- [nut-zindex] El nut se dibuja DESPUÉS de las cuerdas (SVG paint order). Confirmed 2026-05.
- [nut-height-fixed] `nutH = s.nutWidth` siempre — garantiza altura consistente entre diagramas. Confirmed 2026-05.
- [fret-lines] Extensión ±0.5px en líneas horizontales + strings ±0.5px vertical. Confirmed 2026-05.
- [svg-border-outward] Border crece hacia fuera: `viewBox="-bw -bw totalW+2bw totalH+2bw"`. Confirmed 2026-05.
- [tuning-api] `chord.tuning` es musical (no visual) — sirve para labels Y cálculo de notas. Confirmed 2026-05.
- [consistent-sizes] Padding siempre reserva espacio para fret label (vertical: padLeft asimétrico; horizontal: fretLabelH siempre). Confirmed 2026-05.
- [scale-frets] `frets: (number|number[])[]` — array para múltiples notas por cuerda (escalas). Confirmed 2026-05.
- [scale-dots] `dotColors` / `dotLabels` van en paralelo a cada array de trastes; el host pone sus propios grados (notae solo sabe intervalos desde `root`). Un `0` dentro de un array se dibuja como el anillo de cuerda al aire, salvo con `showOpenNotes: false`. Hasta el 2026-12-25 venía apagado y las escalas perdían esas notas. Confirmed 2026-12.
- [piano-highlight] `pianoHighlight` ('dot' por defecto, 'key', 'both') y `chord.highlights` tecla a tecla, que usa MODUS para iluminar solo lo que suena. Sobre la tecla iluminada se escribe en blanco o negro según contraste (`readableOn`, solo colores hex). Confirmed 2026-12.
- [data-note] Cada tecla del piano lleva `data-note` (sostenidos + octava): el host engancha clicks por atributo, nunca por el orden de pintado (blancas y luego negras). Confirmed 2026-10.
- [horizontal-strings] En orientación horizontal, string 0 (low) va abajo para diestros. Confirmed 2026-05.
- [chord-name-centered] En vertical con padding asimétrico, chord name se centra sobre el GRID (`padLeft + gridW/2`), no sobre totalW. Confirmed 2026-05.
- [filter-piano] Filters apply only to dots group (not keys). Chord name and note labels also inside filter group. Keys always unfiltered. Confirmed 2026-05.
- [nut-follows-string-width] Nut extends `stringWidth/2` on each side to cover outer strings at any thickness. Confirmed 2026-05.
- [label-position] `stringLabelPosition` and `pianoNoteLabelPosition` redistribute padding — total diagram size stays constant. Confirmed 2026-05.
- [transparent-poc] `backgroundColor`/`borderColor` accept `'transparent'` (valid SVG). POC uses checkbox to handle this since `<input type="color">` doesn't support it. Confirmed 2026-05.
- [banjo-string-order] Drone (5ª cuerda) va en index 0 (izquierda). frets[] usa valores absolutos. frets[i]===stringOffset[i] = al aire, sin dot; antes de la clavija no hay cuerda, y las notas se cuentan desde ella. UMT cuenta desde la clavija: el playground convierte. Confirmed 2026-12.
- [umt-note-to-string] `PianoChord.keys` acepta strings, no objetos Note de UMT. Conversión: `notes.map(n => n.name)`. notae es zero deps — no acoplar al tipo Note. Confirmed 2026-05.
- [fret-label-padleft] Fret label con baseFret siempre en `padLeft` — no relativo a x1 de la línea de traste, para que quede fuera del grid aunque haya cuerdas con offset. Confirmed 2026-05.
- [hex-layout] Un layout isomórfico son dos intervalos en filas de hexágonos con punta arriba: derecha y arriba-derecha. En columnas se gira un cuarto a la izquierda (derecha → arriba, arriba-derecha → arriba-izquierda): la tabla armónica `{7, 3}` en columnas da quinta arriba, tercera mayor arriba-derecha, menor arriba-izquierda. La celda central toca `center`; solo celdas enteras dentro del área. La teoría (qué notas, qué color) la pone el host. Confirmed 2026-10.
- [peg-indicator] Círculo abierto centrado en el slot justo encima de donde empieza la cuerda offset: `fretY(relOff) - fretSpacing/2`. Confirmed 2026-05.

---

## Preferences

- Estilo visual de referencia: musicca.com — limpio, minimalista, dots verdes, sin sombras
- Color por defecto: `#5aaa5a` para dots, barre y teclas activas de piano
- Nut a ras de las cuerdas (sin sobresalir lateralmente)
- `pianoBlackKeyShift: 0.22` (fracción validada visualmente)
- Labels de cuerda en mayúsculas (E no e)
- Panel de tweaks ocultable — solo es una herramienta POC. Los usuarios configuran con valores reales en StyleOptions.

---

## Defaults validados

```json
{
  "fontFamily": "Arial, sans-serif",
  "chordNameSize": 17, "chordNameY": 30,
  "chordNameGap": 11, "chordNameGapH": 32, "chordNameGapP": 17,
  "chordNameColor": "#000000",
  "fingerNumberSize": 11, "pianoFingerNumberSize": 11,
  "fretLabelSize": 11, "fretLabelGap": 20, "fretLabelColor": "#555555",
  "dotRadius": 9, "stringSpacing": 19, "fretSpacing": 23,
  "numFrets": 5, "nutWidth": 4, "nutColor": "#333333",
  "stringWidth": 1, "fretWidth": 1,
  "dotColor": "#5aaa5a", "dotTextColor": "#ffffff",
  "stringColor": "#aaaaaa", "fretColor": "#cccccc",
  "barreColor": "#5aaa5a",
  "indicatorSize": 4, "indicatorStrokeWidth": 1.5,
  "indicatorColor": "#555555", "indicatorZoneSize": 18,
  "activeKeyColor": "#5aaa5a",
  "pianoWhiteKeyW": 28, "pianoWhiteKeyH": 137,
  "pianoWhiteKeyColor": "#ffffff", "pianoBlackKeyColor": "#222222",
  "pianoWhiteKeyStrokeColor": "#bbbbbb", "pianoBlackKeyStrokeColor": "#222222",
  "pianoKeyStrokeWidth": 1,
  "pianoBlackKeyShift": 0.22,
  "pianoBlackKeyWidthRatio": 0.58, "pianoBlackKeyHeightRatio": 0.62,
  "pianoWhiteKeyRadius": 3, "pianoBlackKeyRadius": 2,
  "pianoWhiteDotOffset": 5, "pianoBlackDotOffset": 4,
  "pianoDotRadius": 7, "pianoHighlight": "dot",
  "pianoNoteLabelSize": 11, "pianoNoteLabelOffset": 6,
  "pianoNoteLabelPosition": "bottom",
  "pianoBlackKeyLabelColor": "#555555",
  "backgroundColor": "transparent", "borderColor": "transparent",
  "borderWidth": 0, "borderRadius": 0, "diagramPadding": 0,
  "showPianoNoteLabels": true, "showDegrees": false,
  "showFingerNumbers": true, "showStringLabels": true,
  "stringLabelMode": "tuning", "stringLabelPosition": "bottom",
  "stringLabelSize": 11, "stringLabelColor": "#999999",
  "stringLabelGap": 4, "pianoNoteLabelGap": 4, "bowedTickSize": 5,
  "fretLabelGapH": 8,
  "showNoteNames": false, "preferFlats": false, "showOpenNotes": true,
  "leftHanded": false, "orientation": "vertical",
  "filterStyle": "clean",
  "glowColor": "#5aaa5a", "glowBlur": 2.5, "glowOpacity": 0.8,
  "shadowX": 2, "shadowY": 3, "shadowBlur": 2, "shadowOpacity": 0.25,
  "shadowColor": "#000000"
}
```

---

## TODO

- [ ] renderHarmonica — layout horizontal de agujeros numerados, blow/draw, bends. Sin librerías de referencia. Retomar con caso de uso concreto.
- [ ] renderVibraphone — alias visual de renderPiano, defaults metálicos, proporciones propias
- [ ] Rejilla isomórfica en EDO distintos de 12 (Bosanquet-Wilson): `hexGrid` solo conoce semitonos MIDI
- [ ] SVGuitar (npm) — revisar como referencia/competidor
- [ ] Playground: múltiples voicings en la misma posición — `getFretboardVoicings` puede devolver varios acordes con el mismo `baseFret`. Decidir cómo exponerlos: flechas prev/next, grid de miniaturas, o selector numérico. Actualmente se muestra solo el primero que coincide con la posición.
- [ ] Fret layout variants — variantes visuales del grid de trastes (minor, no cambio de API):
  - Fan frets (multiscale): cada traste es una línea diagonal, ángulo variable por cuerda
  - True temperament frets: trastes en zigzag por cuerda para entonación pura
  - Microtonal frets: trastes adicionales entre los cromáticos estándar (EDO 24, 31, 53…)

Lo pasado: `state-history.md`.
