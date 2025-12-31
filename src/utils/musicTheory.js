// Music theory utilities for melody generation

const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

const CHORD_INTERVALS = {
  'major': [0, 4, 7],
  'minor': [0, 3, 7],
  'dim': [0, 3, 6],
  'aug': [0, 4, 8],
  'maj7': [0, 4, 7, 11],
  '7': [0, 4, 7, 10],
  'm7': [0, 3, 7, 10],
  'sus4': [0, 5, 7],
  'sus2': [0, 2, 7]
}

export function parseChord(chordString) {
  const match = chordString.match(/^([A-G][#b]?)(.*)$/)
  if (!match) return null

  let root = match[1]
  let quality = match[2].toLowerCase()

  // Normalize flats to sharps
  if (root.includes('b')) {
    const noteIndex = NOTES.indexOf(root[0])
    root = NOTES[(noteIndex - 1 + 12) % 12]
  }

  // Determine chord quality
  if (quality === 'm' || quality === 'min') quality = 'minor'
  else if (quality === '') quality = 'major'
  else if (!CHORD_INTERVALS[quality]) quality = 'major'

  return { root, quality }
}

export function getChordNotes(chordString) {
  const parsed = parseChord(chordString)
  if (!parsed) return []

  const rootIndex = NOTES.indexOf(parsed.root)
  if (rootIndex === -1) return []

  const intervals = CHORD_INTERVALS[parsed.quality] || CHORD_INTERVALS.major
  return intervals.map(interval => NOTES[(rootIndex + interval) % 12])
}

export function getScale(root, type = 'major') {
  const rootIndex = NOTES.indexOf(root)
  if (rootIndex === -1) return []

  const intervals = type === 'major'
    ? [0, 2, 4, 5, 7, 9, 11] // Major scale
    : [0, 2, 3, 5, 7, 8, 10] // Minor scale

  return intervals.map(interval => NOTES[(rootIndex + interval) % 12])
}

export function noteToMidi(note, octave) {
  const noteIndex = NOTES.indexOf(note)
  if (noteIndex === -1) return 60 // Default to middle C
  return (octave + 1) * 12 + noteIndex
}

export function midiToNote(midi) {
  const octave = Math.floor(midi / 12) - 1
  const note = NOTES[midi % 12]
  return { note, octave }
}

export function getNotesInRange(notes, startOctave, endOctave) {
  const result = []
  for (let octave = startOctave; octave <= endOctave; octave++) {
    notes.forEach(note => {
      result.push({ note, octave, midi: noteToMidi(note, octave) })
    })
  }
  return result
}

export function getInterval(note1, note2) {
  const index1 = NOTES.indexOf(note1)
  const index2 = NOTES.indexOf(note2)
  return (index2 - index1 + 12) % 12
}

export function isConsonant(note1, note2) {
  const interval = getInterval(note1, note2)
  // Consonant intervals: unison, major/minor 3rd, perfect 4th/5th, octave
  return [0, 3, 4, 5, 7, 8, 9, 12].includes(interval)
}

// Detect the most likely key from a chord progression
export function detectKey(chordProgression) {
  if (!chordProgression || chordProgression.length === 0) return { root: 'C', type: 'major' }

  // Try to detect key from first chord (simple heuristic)
  const firstChord = parseChord(chordProgression[0])
  if (!firstChord) return { root: 'C', type: 'major' }

  return { root: firstChord.root, type: firstChord.quality === 'minor' ? 'minor' : 'major' }
}

// Get roman numeral for a chord in a given key
export function getRomanNumeral(chordString, keyRoot, keyType = 'major') {
  const parsed = parseChord(chordString)
  if (!parsed) return ''

  const scale = getScale(keyRoot, keyType)
  const chordRootIndex = NOTES.indexOf(parsed.root)

  // Find position in scale
  let scaleDegree = -1
  for (let i = 0; i < scale.length; i++) {
    if (NOTES.indexOf(scale[i]) === chordRootIndex) {
      scaleDegree = i
      break
    }
  }

  if (scaleDegree === -1) {
    // Chord not in scale, try to find closest
    const keyRootIndex = NOTES.indexOf(keyRoot)
    scaleDegree = (chordRootIndex - keyRootIndex + 12) % 12
    // Map to closest scale degree
    const scaleIntervals = keyType === 'major' ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 8, 10]
    scaleDegree = scaleIntervals.indexOf(scaleDegree)
    if (scaleDegree === -1) return '?'
  }

  const romanNumerals = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']
  let numeral = romanNumerals[scaleDegree]

  // Use lowercase for minor chords
  if (parsed.quality === 'minor') {
    numeral = numeral.toLowerCase()
  } else if (parsed.quality === 'dim') {
    numeral = numeral.toLowerCase() + '°'
  } else if (parsed.quality === 'aug') {
    numeral = numeral + '+'
  }

  return numeral
}

// Convert roman numeral to chord name in a given key
export function romanNumeralToChord(romanNumeral, keyRoot = 'C', keyType = 'major') {
  const roman = romanNumeral.trim()
  if (!roman) return null

  // Parse the roman numeral
  const isLowerCase = roman[0] === roman[0].toLowerCase()
  const isDiminished = roman.includes('°') || roman.includes('dim')
  const isAugmented = roman.includes('+') || roman.includes('aug')
  const isSeventh = roman.includes('7')

  // Extract the base numeral
  const baseNumeral = roman.replace(/[°+]/g, '').replace(/dim|aug|7/gi, '').toUpperCase()

  // Map roman numerals to scale degrees (0-indexed)
  const numeralMap = { 'I': 0, 'II': 1, 'III': 2, 'IV': 3, 'V': 4, 'VI': 5, 'VII': 6 }
  const scaleDegree = numeralMap[baseNumeral]

  if (scaleDegree === undefined) return null

  // Get the scale
  const scale = getScale(keyRoot, keyType)
  const chordRoot = scale[scaleDegree]

  // Determine chord quality
  let quality = ''
  if (isDiminished) {
    quality = 'dim'
  } else if (isAugmented) {
    quality = 'aug'
  } else if (isLowerCase) {
    quality = isSeventh ? 'm7' : 'm'
  } else {
    quality = isSeventh ? '7' : ''
  }

  return chordRoot + quality
}
