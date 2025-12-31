/**
 * ABC Notation Exporter
 * Converts melody objects to ABC notation format for use with abcjs.net and other tools
 */

import { formatAlgorithmName } from './melodyGenerator'
import { formatBassStyleName } from './bassGenerator'

/**
 * Converts a MIDI number to ABC notation
 * @param {number} midi - MIDI note number
 * @returns {string} ABC notation (e.g., "C", "^C", "_D", "c", "c'", "C,")
 */
function midiToABC(midi) {
  const noteNames = ['C', '^C', 'D', '^D', 'E', 'F', '^F', 'G', '^G', 'A', '^A', 'B']
  const octave = Math.floor(midi / 12) - 1
  const noteIndex = midi % 12
  let noteName = noteNames[noteIndex]

  // ABC notation octave system:
  // C, D, E ... = octave 3 (bass)
  // C D E ... = octave 4 (middle C octave)
  // c d e ... = octave 5 (treble)
  // c' d' e' ... = octave 6
  // c'' d'' e'' ... = octave 7

  if (octave <= 3) {
    // Bass notes - uppercase with commas
    noteName = noteName.replace('^', '^').toUpperCase()
    const commas = 3 - octave
    return noteName + ','.repeat(Math.max(0, commas))
  } else if (octave === 4) {
    // Middle octave - uppercase
    return noteName.replace('^', '^').toUpperCase()
  } else {
    // Treble notes - lowercase with apostrophes
    noteName = noteName.replace('^', '^').toLowerCase()
    const apostrophes = octave - 5
    return noteName + "'".repeat(Math.max(0, apostrophes))
  }
}

/**
 * Converts beat duration to ABC notation length
 * @param {number} beats - Duration in beats
 * @returns {string} ABC length notation (e.g., "", "2", "/2", "3/2")
 */
function beatsToABCLength(beats) {
  // ABC uses L:1/8 (eighth note) as default unit length
  // So we need to convert beats (quarter notes) to eighths
  const eighths = beats * 2

  if (eighths === 1) return ''      // Single eighth note (default)
  if (eighths === 2) return '2'     // Quarter note
  if (eighths === 3) return '3'     // Dotted quarter
  if (eighths === 4) return '4'     // Half note
  if (eighths === 6) return '6'     // Dotted half
  if (eighths === 8) return '8'     // Whole note
  if (eighths === 0.5) return '/2'  // Sixteenth note

  // For other values, use fraction
  if (eighths < 1) return `/${Math.round(1/eighths)}`
  return Math.round(eighths).toString()
}

/**
 * Groups notes by chord for better formatting
 * @param {Array} notes - Array of note objects
 * @returns {Array} Array of chord groups
 */
function groupNotesByChord(notes) {
  const groups = []
  let currentGroup = null

  notes.forEach(note => {
    if (!currentGroup || currentGroup.chord !== note.chord) {
      currentGroup = {
        chord: note.chord,
        chordIndex: note.chordIndex,
        notes: []
      }
      groups.push(currentGroup)
    }
    currentGroup.notes.push(note)
  })

  return groups
}

/**
 * Determines the key signature from chord progression
 * @param {Array} chordProgression - Array of chord strings
 * @returns {string} ABC key notation (e.g., "Cmaj", "Amin")
 */
function determineKey(chordProgression) {
  if (!chordProgression || chordProgression.length === 0) {
    return 'Cmaj'
  }

  // Use the first chord as the key
  const firstChord = chordProgression[0]

  // Check if it's minor
  if (firstChord.includes('m') && !firstChord.includes('maj')) {
    return firstChord.replace(/m.*/, 'min')
  }

  // Major key
  return firstChord.replace(/[^A-G#b].*/, 'maj')
}

/**
 * Exports a melody to ABC notation format
 * @param {Object} melody - Melody object with notes, algorithm, bpm, etc.
 * @param {Array} chordProgression - Array of chord strings
 * @returns {string} ABC notation string
 */
export function exportToABC(melody, chordProgression) {
  if (!melody || !melody.notes || melody.notes.length === 0) {
    throw new Error('Invalid melody object')
  }

  const groups = groupNotesByChord(melody.notes)
  const key = determineKey(chordProgression)
  const bpm = melody.bpm || 120
  const hasBass = melody.bass && melody.bass.notes && melody.bass.notes.length > 0

  // Build ABC header
  let abc = 'X:1\n'
  abc += 'T:Generated Melody\n'
  abc += `C:${melody.algorithm ? formatAlgorithmName(melody.algorithm) : 'Versificator'}\n`

  if (hasBass) {
    abc += `N:Bass: ${melody.bass.style ? formatBassStyleName(melody.bass.style) : 'Bass Line'}\n`
  }

  abc += 'M:4/4\n'
  abc += 'L:1/8\n'
  abc += `Q:1/4=${bpm}\n`
  abc += `K:${key}\n`

  // If we have bass, use multiple voices
  if (hasBass) {
    // Voice 1: Melody
    abc += 'V:1 clef=treble name="Melody"\n'

    groups.forEach((group, groupIndex) => {
      // Add chord symbol
      abc += `"${group.chord}"`

      // Add notes for this chord
      group.notes.forEach((note, noteIndex) => {
        const abcNote = midiToABC(note.midi)
        const length = beatsToABCLength(note.duration)
        abc += abcNote + length

        // Add space between notes for readability
        if (noteIndex < group.notes.length - 1) {
          abc += ' '
        }
      })

      // Add bar line after each chord
      abc += ' |'

      // Add newline every 4 chords for readability, but not after the last chord
      if ((groupIndex + 1) % 4 === 0 && groupIndex < groups.length - 1) {
        abc += '\n'
      } else if (groupIndex < groups.length - 1) {
        abc += ' '
      }
    })

    abc += '\n'

    // Voice 2: Bass
    abc += 'V:2 clef=bass name="Bass"\n'

    const bassGroups = groupNotesByChord(melody.bass.notes)
    bassGroups.forEach((group, groupIndex) => {
      // Add chord symbol (optional, can be removed if cluttered)
      // abc += `"${group.chord}"`

      // Add bass notes for this chord
      group.notes.forEach((note, noteIndex) => {
        const abcNote = midiToABC(note.midi)
        const length = beatsToABCLength(note.duration)
        abc += abcNote + length

        // Add space between notes for readability
        if (noteIndex < group.notes.length - 1) {
          abc += ' '
        }
      })

      // Add bar line after each chord
      abc += ' |'

      // Add newline every 4 chords for readability, but not after the last chord
      if ((groupIndex + 1) % 4 === 0 && groupIndex < bassGroups.length - 1) {
        abc += '\n'
      } else if (groupIndex < bassGroups.length - 1) {
        abc += ' '
      }
    })

    abc += '\n'
  } else {
    // Single voice: Melody only
    groups.forEach((group, groupIndex) => {
      // Add chord symbol
      abc += `"${group.chord}"`

      // Add notes for this chord
      group.notes.forEach((note, noteIndex) => {
        const abcNote = midiToABC(note.midi)
        const length = beatsToABCLength(note.duration)
        abc += abcNote + length

        // Add space between notes for readability
        if (noteIndex < group.notes.length - 1) {
          abc += ' '
        }
      })

      // Add bar line after each chord (or every 4 beats)
      abc += ' |'

      // Add newline every 4 chords for readability, but not after the last chord
      if ((groupIndex + 1) % 4 === 0 && groupIndex < groups.length - 1) {
        abc += '\n'
      } else if (groupIndex < groups.length - 1) {
        abc += ' '
      }
    })

    // Add final newline
    abc += '\n'
  }

  return abc
}

/**
 * Copies ABC notation to clipboard
 * @param {string} abcNotation - ABC notation string
 * @returns {Promise} Promise that resolves when copied
 */
export async function copyABCToClipboard(abcNotation) {
  try {
    await navigator.clipboard.writeText(abcNotation)
    return true
  } catch (error) {
    console.error('Failed to copy to clipboard:', error)
    throw error
  }
}

/**
 * Downloads ABC notation as a .abc file
 * @param {string} abcNotation - ABC notation string
 * @param {string} filename - Filename (without extension)
 */
export function downloadABCFile(abcNotation, filename = 'melody') {
  const blob = new Blob([abcNotation], { type: 'text/plain' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${filename}.abc`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
