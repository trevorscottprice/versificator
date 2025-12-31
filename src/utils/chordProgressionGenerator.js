// Common chord progression templates
// Using roman numerals: I, ii, iii, IV, V, vi, vii°

const PROGRESSION_TEMPLATES = [
  // Very common progressions (high weight)
  { pattern: ['I', 'V', 'vi', 'IV'], weight: 10, name: 'Pop progression' },
  { pattern: ['I', 'IV', 'V', 'I'], weight: 8, name: 'Classic' },
  { pattern: ['vi', 'IV', 'I', 'V'], weight: 8, name: 'Emotional' },
  { pattern: ['I', 'vi', 'IV', 'V'], weight: 7, name: '50s progression' },
  { pattern: ['ii', 'V', 'I'], weight: 6, name: 'Jazz turnaround' },
  { pattern: ['I', 'V', 'vi', 'iii', 'IV', 'I', 'IV', 'V'], weight: 5, name: 'Pachelbel Canon' },

  // Moderately common (medium weight)
  { pattern: ['I', 'iii', 'vi', 'IV'], weight: 4, name: 'Alternative' },
  { pattern: ['vi', 'V', 'IV', 'V'], weight: 4, name: 'Sensitive' },
  { pattern: ['I', 'bVII', 'IV', 'I'], weight: 3, name: 'Mixolydian' },
  { pattern: ['i', 'bVII', 'bVI', 'V'], weight: 3, name: 'Andalusian' },
  { pattern: ['I', 'IV', 'vi', 'V'], weight: 4, name: 'Hopeful' },

  // Spicy/interesting progressions (lower weight)
  { pattern: ['I', 'bIII', 'bVII', 'IV'], weight: 2, name: 'Modal mixture' },
  { pattern: ['i', 'iv', 'VII', 'III'], weight: 2, name: 'Natural minor' },
  { pattern: ['I', 'II', 'IV', 'I'], weight: 2, name: 'Secondary dominant' },
  { pattern: ['vi', 'II', 'V', 'I'], weight: 2, name: 'Minor deceptive' },
  { pattern: ['I', 'iii', 'IV', 'iv'], weight: 1.5, name: 'Beatles style' },
  { pattern: ['I', 'bVI', 'bVII', 'I'], weight: 1.5, name: 'Aeolian' },
  { pattern: ['I', 'v', 'vi', 'III'], weight: 1, name: 'Chromatic mediant' },
  { pattern: ['i', 'VI', 'III', 'VII'], weight: 1, name: 'Dramatic minor' },
]

// Mapping roman numerals to actual chords in different keys
const ROMAN_TO_CHORD = {
  major: {
    'I': (root) => root,
    'ii': (root) => getRelativeChord(root, 2, 'm'),
    'iii': (root) => getRelativeChord(root, 4, 'm'),
    'IV': (root) => getRelativeChord(root, 5),
    'V': (root) => getRelativeChord(root, 7),
    'vi': (root) => getRelativeChord(root, 9, 'm'),
    'vii°': (root) => getRelativeChord(root, 11, 'dim'),
    'bVII': (root) => getRelativeChord(root, 10),
    'bVI': (root) => getRelativeChord(root, 8),
    'bIII': (root) => getRelativeChord(root, 3),
    'II': (root) => getRelativeChord(root, 2),
    'III': (root) => getRelativeChord(root, 4),
    'VII': (root) => getRelativeChord(root, 11),
    'v': (root) => getRelativeChord(root, 7, 'm'),
  },
  minor: {
    'i': (root) => root + 'm',
    'ii°': (root) => getRelativeChord(root, 2, 'dim'),
    'III': (root) => getRelativeChord(root, 3),
    'iv': (root) => getRelativeChord(root, 5, 'm'),
    'v': (root) => getRelativeChord(root, 7, 'm'),
    'V': (root) => getRelativeChord(root, 7),
    'VI': (root) => getRelativeChord(root, 8),
    'VII': (root) => getRelativeChord(root, 10),
    'bVI': (root) => getRelativeChord(root, 8),
    'bVII': (root) => getRelativeChord(root, 10),
    'II': (root) => getRelativeChord(root, 2),
  }
}

const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

function getRelativeChord(root, semitones, quality = '') {
  // Remove any quality suffix from root
  const cleanRoot = root.replace(/m|dim|aug|maj7|7|sus.*$/g, '')
  const rootIndex = NOTES.indexOf(cleanRoot)
  if (rootIndex === -1) return root

  const newRootIndex = (rootIndex + semitones) % 12
  const newRoot = NOTES[newRootIndex]
  return newRoot + quality
}

function weightedRandom(items, weights) {
  const totalWeight = weights.reduce((sum, w) => sum + w, 0)
  let random = Math.random() * totalWeight

  for (let i = 0; i < items.length; i++) {
    if (random < weights[i]) {
      return items[i]
    }
    random -= weights[i]
  }
  return items[items.length - 1]
}

export function generateRandomChordProgression() {
  // Choose a random key
  const keys = ['C', 'G', 'D', 'A', 'E', 'F', 'Am', 'Em', 'Dm']
  const key = keys[Math.floor(Math.random() * keys.length)]

  // Determine if major or minor
  const isMinor = key.includes('m')
  const keyRoot = isMinor ? key.replace('m', '') : key
  const mode = isMinor ? 'minor' : 'major'

  // Select a progression template using weighted random
  const templates = PROGRESSION_TEMPLATES
  const weights = templates.map(t => t.weight)
  const selectedTemplate = weightedRandom(templates, weights)

  // Convert roman numerals to actual chords
  const mapping = ROMAN_TO_CHORD[mode]
  const progression = selectedTemplate.pattern.map(roman => {
    const converter = mapping[roman]
    if (converter) {
      return converter(keyRoot)
    }
    // Fallback if roman numeral not found
    return keyRoot
  })

  return {
    progression,
    key: key,
    template: selectedTemplate.name
  }
}
