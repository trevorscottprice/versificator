// Bass melody generation utilities
import { getChordNotes, parseChord, getNotesInRange } from './musicTheory'
import { RHYTHM_STYLES } from './rhythmPatterns'

export const BASS_STYLES = {
  ROOT_NOTES: 'root_notes',
  WALKING_BASS: 'walking_bass',
  CHORD_TONES: 'chord_tones',
  OCTAVE_JUMP: 'octave_jump'
}

// Utility function to convert bass style names to friendly display format
export function formatBassStyleName(styleKey) {
  return styleKey
    .replace(/_/g, ' ')
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')
}

// Bass-specific rhythm patterns (simpler and slower than melody)
function generateBassRhythm(totalBeats, style) {
  const HALF = 2.0
  const DOTTED_QUARTER = 1.5
  const QUARTER = 1.0
  const EIGHTH = 0.5
  const DOTTED_EIGHTH = 0.75
  const SIXTEENTH = 0.25

  switch (style) {
    case 'whole':
      // One note per 2 beats
      return [HALF]

    case 'half':
      // Two notes per 2 beats
      return [QUARTER, QUARTER]

    case 'quarter':
      // Four notes per 2 beats
      return [EIGHTH, EIGHTH, EIGHTH, EIGHTH]

    case 'gallop':
      // Dotted "boom-tick" drive: two dotted-eighth + sixteenth cells (straight, not swung)
      return [DOTTED_EIGHTH, SIXTEENTH, DOTTED_EIGHTH, SIXTEENTH]

    case 'tresillo':
      // 3+3+2: onsets on 1, the "a" of 1, and the "and" of 2.
      // Beat 2's downbeat is tied over, not struck — that's the syncopation.
      return [DOTTED_EIGHTH, DOTTED_EIGHTH, EIGHTH]

    case 'habanera':
      // Tango / "Habanera" cell: dotted-eighth, sixteenth, then two eighths.
      // Onset on 1 and the "a" of 1, then even eighths through beat 2.
      return [DOTTED_EIGHTH, SIXTEENTH, EIGHTH, EIGHTH]

    case 'charleston':
      // Classic jazz/funk figure: hit on beat 1, tie over beat 2,
      // then push the "and" of 2.
      return [DOTTED_QUARTER, EIGHTH]

    default:
      // Mixed pattern with emphasis on strong beats
      const patterns = [
        [HALF],
        [QUARTER, QUARTER],
        [QUARTER + EIGHTH, EIGHTH],
        [EIGHTH, QUARTER + EIGHTH]
      ]
      return patterns[Math.floor(Math.random() * patterns.length)]
  }
}

// Root notes only - most basic bass line
function generateBassRootNotes(chordProgression, config = {}) {
  const {
    octaveRange = [2, 3],
    rhythmStyle = 'whole',
    chordTimes = null  // Times from melody for alignment
  } = config

  const bassLine = []
  const beatsPerChord = 2

  chordProgression.forEach((chord, chordIndex) => {
    const parsed = parseChord(chord)
    if (!parsed) return

    // Get only the root note
    const rootNote = parsed.root
    const availableNotes = getNotesInRange([rootNote], octaveRange[0], octaveRange[1])

    // Prefer lower octave
    const note = availableNotes[0]

    // Use melody's chord time if provided, otherwise use strict grid
    const chordStartTime = chordTimes ? chordTimes[chordIndex] : (chordIndex * beatsPerChord)

    // Calculate actual chord duration from melody timing
    const nextChordTime = chordTimes && chordIndex < chordTimes.length - 1
      ? chordTimes[chordIndex + 1]
      : chordStartTime + beatsPerChord
    const actualChordDuration = nextChordTime - chordStartTime

    const rhythmPattern = generateBassRhythm(beatsPerChord, rhythmStyle)
    const totalRhythmBeats = rhythmPattern.reduce((sum, d) => sum + d, 0)

    let currentTime = chordStartTime
    rhythmPattern.forEach((duration) => {
      // Scale duration to match melody's actual chord timing
      const scaledDuration = (duration / totalRhythmBeats) * actualChordDuration

      bassLine.push({
        ...note,
        duration: scaledDuration,
        time: currentTime,
        chord,
        chordIndex
      })
      currentTime += scaledDuration
    })
  })

  return {
    notes: bassLine,
    style: BASS_STYLES.ROOT_NOTES,
    parameters: config
  }
}

// Walking bass - stepwise motion with chromatic approach notes
function generateBassWalkingBass(chordProgression, config = {}) {
  const {
    octaveRange = [2, 3],
    rhythmStyle = 'quarter',
    chordTimes = null  // Times from melody for alignment
  } = config

  const bassLine = []
  const beatsPerChord = 2
  let lastMidi = null

  // Generate all chromatic notes in range for passing tones
  const allChromaticNotes = []
  for (let octave = octaveRange[0]; octave <= octaveRange[1]; octave++) {
    for (let midi = octave * 12 + 12; midi < (octave + 1) * 12 + 12; midi++) {
      const noteIndex = midi % 12
      const notes = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
      allChromaticNotes.push({
        note: notes[noteIndex],
        octave: Math.floor(midi / 12) - 1,
        midi: midi
      })
    }
  }

  chordProgression.forEach((chord, chordIndex) => {
    const chordNotes = getChordNotes(chord)
    const chordTones = getNotesInRange(chordNotes, octaveRange[0], octaveRange[1])
    const sortedChordTones = [...chordTones].sort((a, b) => a.midi - b.midi)

    const rhythmPattern = generateBassRhythm(beatsPerChord, rhythmStyle)
    // Use melody's chord time if provided, otherwise use strict grid
    const chordStartTime = chordTimes ? chordTimes[chordIndex] : (chordIndex * beatsPerChord)

    // Calculate actual chord duration from melody timing
    const nextChordTime = chordTimes && chordIndex < chordTimes.length - 1
      ? chordTimes[chordIndex + 1]
      : chordStartTime + beatsPerChord
    const actualChordDuration = nextChordTime - chordStartTime
    const totalRhythmBeats = rhythmPattern.reduce((sum, d) => sum + d, 0)

    let currentTime = chordStartTime

    // Get next chord's root for approach notes
    const nextChord = chordIndex < chordProgression.length - 1 ? chordProgression[chordIndex + 1] : null
    const nextChordRoot = nextChord ? getNotesInRange([getChordNotes(nextChord)[0]], octaveRange[0], octaveRange[1])[0] : null

    rhythmPattern.forEach((duration, idx) => {
      // Scale duration to match melody's actual chord timing
      const scaledDuration = (duration / totalRhythmBeats) * actualChordDuration
      let note

      // First note of each chord - always use a chord tone (preferably root)
      if (idx === 0) {
        if (!lastMidi) {
          // Very first note - use root
          note = sortedChordTones[0]
        } else {
          // Find closest chord tone to last note for smooth voice leading
          const closest = sortedChordTones.reduce((prev, curr) => {
            return Math.abs(curr.midi - lastMidi) < Math.abs(prev.midi - lastMidi) ? curr : prev
          })
          note = closest
        }
      }
      // Last note of chord - use approach note to next chord if available
      else if (idx === rhythmPattern.length - 1 && nextChordRoot) {
        const targetMidi = nextChordRoot.midi
        // Use chromatic approach (half step below or above)
        const approachOptions = allChromaticNotes.filter(n =>
          Math.abs(n.midi - targetMidi) === 1 && Math.abs(n.midi - lastMidi) <= 3
        )
        if (approachOptions.length > 0) {
          // Prefer approach from below
          const fromBelow = approachOptions.find(n => n.midi === targetMidi - 1)
          note = fromBelow || approachOptions[0]
        } else {
          // No good approach note, use a chord tone
          const nearby = sortedChordTones.filter(n => Math.abs(n.midi - lastMidi) <= 3)
          note = nearby.length > 0 ? nearby[0] : sortedChordTones[0]
        }
      }
      // Middle notes - mix of chord tones and passing tones
      else {
        // 70% chance of chord tone, 30% chance of chromatic passing tone
        if (Math.random() < 0.7) {
          // Use chord tone - but ensure we MOVE (filter out the current note)
          const nearby = sortedChordTones.filter(n =>
            Math.abs(n.midi - lastMidi) >= 1 && Math.abs(n.midi - lastMidi) <= 4
          )
          if (nearby.length > 0) {
            // Prefer stepwise motion (1-2 semitones)
            const stepwise = nearby.filter(n => Math.abs(n.midi - lastMidi) <= 2)
            if (stepwise.length > 0) {
              note = stepwise[Math.floor(Math.random() * stepwise.length)]
            } else {
              note = nearby[Math.floor(Math.random() * nearby.length)]
            }
          } else {
            // If no nearby notes, pick a different chord tone
            const different = sortedChordTones.filter(n => n.midi !== lastMidi)
            note = different.length > 0 ? different[0] : sortedChordTones[0]
          }
        } else {
          // Use chromatic passing tone (stepwise from last note)
          const passingOptions = allChromaticNotes.filter(n =>
            Math.abs(n.midi - lastMidi) === 1 || Math.abs(n.midi - lastMidi) === 2
          )
          if (passingOptions.length > 0) {
            note = passingOptions[Math.floor(Math.random() * passingOptions.length)]
          } else {
            // Fallback to a different chord tone
            const different = sortedChordTones.filter(n => n.midi !== lastMidi)
            note = different.length > 0 ? different[0] : sortedChordTones[0]
          }
        }
      }

      bassLine.push({
        ...note,
        duration: scaledDuration,
        time: currentTime,
        chord,
        chordIndex
      })
      currentTime += scaledDuration
      lastMidi = note.midi
    })
  })

  return {
    notes: bassLine,
    style: BASS_STYLES.WALKING_BASS,
    parameters: config
  }
}

// Chord tones bass - alternates between chord tones
function generateBassChordTones(chordProgression, config = {}) {
  const {
    octaveRange = [2, 3],
    rhythmStyle = 'half',
    chordTimes = null  // Times from melody for alignment
  } = config

  const bassLine = []
  const beatsPerChord = 2

  chordProgression.forEach((chord, chordIndex) => {
    const chordNotes = getChordNotes(chord)
    const availableNotes = getNotesInRange(chordNotes, octaveRange[0], octaveRange[1])

    // Sort by MIDI number
    const sortedNotes = [...availableNotes].sort((a, b) => a.midi - b.midi)

    const rhythmPattern = generateBassRhythm(beatsPerChord, rhythmStyle)
    // Use melody's chord time if provided, otherwise use strict grid
    const chordStartTime = chordTimes ? chordTimes[chordIndex] : (chordIndex * beatsPerChord)

    // Calculate actual chord duration from melody timing
    const nextChordTime = chordTimes && chordIndex < chordTimes.length - 1
      ? chordTimes[chordIndex + 1]
      : chordStartTime + beatsPerChord
    const actualChordDuration = nextChordTime - chordStartTime
    const totalRhythmBeats = rhythmPattern.reduce((sum, d) => sum + d, 0)

    let currentTime = chordStartTime
    let noteIndex = 0

    rhythmPattern.forEach((duration) => {
      // Scale duration to match melody's actual chord timing
      const scaledDuration = (duration / totalRhythmBeats) * actualChordDuration

      // Cycle through chord tones
      const note = sortedNotes[noteIndex % sortedNotes.length]
      noteIndex++

      bassLine.push({
        ...note,
        duration: scaledDuration,
        time: currentTime,
        chord,
        chordIndex
      })
      currentTime += scaledDuration
    })
  })

  return {
    notes: bassLine,
    style: BASS_STYLES.CHORD_TONES,
    parameters: config
  }
}

// Octave jump bass - jumps between octaves for rhythmic interest
function generateBassOctaveJump(chordProgression, config = {}) {
  const {
    octaveRange = [2, 3],
    rhythmStyle = 'tresillo',
    chordTimes = null  // Times from melody for alignment
  } = config

  const bassLine = []
  const beatsPerChord = 2

  chordProgression.forEach((chord, chordIndex) => {
    const parsed = parseChord(chord)
    if (!parsed) return

    const rootNote = parsed.root
    const availableNotes = getNotesInRange([rootNote], octaveRange[0], octaveRange[1])

    const rhythmPattern = generateBassRhythm(beatsPerChord, rhythmStyle)
    // Use melody's chord time if provided, otherwise use strict grid
    const chordStartTime = chordTimes ? chordTimes[chordIndex] : (chordIndex * beatsPerChord)

    // Calculate actual chord duration from melody timing
    const nextChordTime = chordTimes && chordIndex < chordTimes.length - 1
      ? chordTimes[chordIndex + 1]
      : chordStartTime + beatsPerChord
    const actualChordDuration = nextChordTime - chordStartTime
    const totalRhythmBeats = rhythmPattern.reduce((sum, d) => sum + d, 0)

    let currentTime = chordStartTime
    let useHighOctave = false

    rhythmPattern.forEach((duration, idx) => {
      // Scale duration to match melody's actual chord timing
      const scaledDuration = (duration / totalRhythmBeats) * actualChordDuration

      // Alternate between octaves, starting low
      const note = availableNotes[useHighOctave ? Math.min(1, availableNotes.length - 1) : 0]
      useHighOctave = !useHighOctave

      bassLine.push({
        ...note,
        duration: scaledDuration,
        time: currentTime,
        chord,
        chordIndex
      })
      currentTime += scaledDuration
    })
  })

  return {
    notes: bassLine,
    style: BASS_STYLES.OCTAVE_JUMP,
    parameters: config
  }
}

// Main bass generation function
export function generateBass(chordProgression, style = BASS_STYLES.ROOT_NOTES, config = {}) {
  const generators = {
    [BASS_STYLES.ROOT_NOTES]: generateBassRootNotes,
    [BASS_STYLES.WALKING_BASS]: generateBassWalkingBass,
    [BASS_STYLES.CHORD_TONES]: generateBassChordTones,
    [BASS_STYLES.OCTAVE_JUMP]: generateBassOctaveJump
  }

  const generator = generators[style] || generateBassRootNotes
  const result = generator(chordProgression, config)

  // Bass stays on strict beat grid - NO tempo variation
  // This ensures it stays aligned with chord changes

  return {
    id: Date.now() + Math.random(),
    timestamp: new Date().toISOString(),
    ...result
  }
}
