export const CHROMATIC = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
export const CHROMATIC_FLAT = ['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B']

export const DEGREE_LABELS = ['R','b2','2','b3','3','4','b5','5','b6','6','b7','7']

const LETTERS = 'CDEFGAB'
const LETTER_SEMITONE = [0, 2, 4, 5, 7, 9, 11]

/** Splits "F##4", "e♭" or "Bb-1" into letter (0 = C), semitones above that C, not folded, and octave. */
export function readNote(name: string): { letter: number; semitones: number; octave: number | null } | null {
  const m = String(name).trim().match(/^([A-Ga-g])([#b♯♭]*)(-?\d+)?$/)
  if (!m) return null
  const letter = LETTERS.indexOf(m[1].toUpperCase())
  let semitones = LETTER_SEMITONE[letter]
  for (const acc of m[2]) semitones += acc === '#' || acc === '♯' ? 1 : -1
  return { letter, semitones, octave: m[3] === undefined ? null : parseInt(m[3]) }
}

/** Pitch class 0–11 of a note name; an octave is ignored ("E#" → 5, "Cb4" → 11). Null when it is not a note. */
export function semitone(note: string): number | null {
  const n = readNote(note)
  return n && ((n.semitones % 12) + 12) % 12
}

/** The note `fret` semitones above an open string; '' when the string's name is not a note. */
export function noteAtFret(openNote: string, fret: number, preferFlats = false): string {
  const open = semitone(openNote)
  if (fret < 0 || open === null) return ''
  return (preferFlats ? CHROMATIC_FLAT : CHROMATIC)[(open + fret) % 12]
}

/** The degree by its distance from the root, with one name per semitone; '' when either is not a note. */
export function degreeLabel(rootNote: string, note: string): string {
  const root = semitone(rootNote), n = semitone(note)
  return root === null || n === null ? '' : DEGREE_LABELS[(n - root + 12) % 12]
}

const SPELLED_DEGREES = new Set(['b2', '2', '#2', 'b3', '3', '4', '#4', 'b5', '5', '#5', 'b6', '6', 'bb7', 'b7', '7'])

/**
 * The degree as the note is written: over C, F# is #4 and Gb b5. A spelling that gives no usual
 * degree (F over F#, where E# was meant) falls back to the distance.
 */
export function spelledDegree(rootNote: string, note: string): string {
  const root = readNote(rootNote), n = readNote(note)
  if (!root || !n) return ''
  const step = (n.letter - root.letter + 7) % 7
  const distance = n.semitones - root.semitones - LETTER_SEMITONE[step]
  const shift = ((distance + 6) % 12 + 12) % 12 - 6
  if (step === 0 && shift === 0) return 'R'
  const label = (shift < 0 ? 'b' : '#').repeat(Math.abs(shift)) + (step + 1)
  return SPELLED_DEGREES.has(label) ? label : degreeLabel(rootNote, note)
}
