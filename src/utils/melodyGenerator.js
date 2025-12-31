import { getChordNotes, getScale, parseChord, getNotesInRange, isConsonant } from './musicTheory'
import { generateRhythmicPattern, generateRhythmWithRepetition, RHYTHM_STYLES } from './rhythmPatterns'

export const GENERATION_ALGORITHMS = {
  CHORD_TONES: 'chord_tones',
  SCALE_BASED: 'scale_based',
  NEIGHBOR_MOTION: 'neighbor_motion',
  ARPEGGIATED: 'arpeggiated',
  RANDOM_WALK: 'random_walk',
  MELODIC_CONTOUR: 'melodic_contour'
}

// Utility function to convert algorithm names to friendly display format
export function formatAlgorithmName(algorithmKey) {
  return algorithmKey
    .replace(/_/g, ' ')
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')
}

function getWeightedRandom(items, weights) {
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

// Helper to create melodic motifs (short repeated patterns)
function createMotif(availableNotes, length = 3) {
  const motif = []
  for (let i = 0; i < length; i++) {
    motif.push(availableNotes[Math.floor(Math.random() * availableNotes.length)])
  }
  return motif
}

export function generateMelodyChordTones(chordProgression, config = {}) {
  const {
    notesPerChord = 4,
    octaveRange = [4, 5],
    rhythmStyle = RHYTHM_STYLES.VARIED
  } = config

  const melody = []
  const beatsPerChord = 2 // Each chord gets exactly 2 beats in 4/4 time

  let motif = null
  let motifUsage = 0

  chordProgression.forEach((chord, chordIndex) => {
    const chordNotes = getChordNotes(chord)
    const availableNotes = getNotesInRange(chordNotes, octaveRange[0], octaveRange[1])

    // Create or reuse motif with some probability
    if (!motif || Math.random() < 0.4) {
      motif = createMotif(availableNotes, 3)
      motifUsage = 0
    }

    // Generate rhythm pattern for this chord (exactly 2 beats)
    const rhythmPattern = generateRhythmWithRepetition(beatsPerChord, 0.4)

    const chordStartTime = chordIndex * beatsPerChord
    let currentTime = chordStartTime

    rhythmPattern.forEach((duration) => {
      // Decide whether to use motif note or random note
      let note
      if (motifUsage < motif.length && Math.random() < 0.6) {
        note = motif[motifUsage % motif.length]
        motifUsage++
      } else {
        note = availableNotes[Math.floor(Math.random() * availableNotes.length)]
      }

      melody.push({
        ...note,
        duration,
        time: currentTime,
        chord,
        chordIndex
      })
      currentTime += duration
    })
  })

  return {
    notes: melody,
    algorithm: GENERATION_ALGORITHMS.CHORD_TONES,
    parameters: config
  }
}

export function generateMelodyScaleBased(chordProgression, config = {}) {
  const {
    notesPerChord = 4,
    octaveRange = [4, 5],
    rhythmStyle = RHYTHM_STYLES.VARIED
  } = config

  const melody = []
  const beatsPerChord = 2 // Each chord gets exactly 2 beats in 4/4 time
  let pitchSequence = [] // Track pitch patterns

  chordProgression.forEach((chord, chordIndex) => {
    const parsed = parseChord(chord)
    if (!parsed) return

    const scale = getScale(parsed.root, parsed.quality === 'minor' ? 'minor' : 'major')
    const availableNotes = getNotesInRange(scale, octaveRange[0], octaveRange[1])

    // Generate rhythm pattern for this chord (exactly 2 beats)
    const rhythmPattern = generateRhythmicPattern(beatsPerChord, rhythmStyle)

    const chordStartTime = chordIndex * beatsPerChord
    let currentTime = chordStartTime

    rhythmPattern.forEach((duration) => {
      // Occasionally repeat previous pitch pattern
      let note
      if (pitchSequence.length >= 3 && Math.random() < 0.3) {
        const prevNote = pitchSequence[Math.floor(Math.random() * Math.min(3, pitchSequence.length))]
        note = availableNotes.find(n => n.midi === prevNote.midi) || availableNotes[Math.floor(Math.random() * availableNotes.length)]
      } else {
        note = availableNotes[Math.floor(Math.random() * availableNotes.length)]
      }

      melody.push({
        ...note,
        duration,
        time: currentTime,
        chord,
        chordIndex
      })
      pitchSequence.push(note)
      if (pitchSequence.length > 6) pitchSequence.shift()

      currentTime += duration
    })
  })

  return {
    notes: melody,
    algorithm: GENERATION_ALGORITHMS.SCALE_BASED,
    parameters: config
  }
}

export function generateMelodyNeighborMotion(chordProgression, config = {}) {
  const {
    notesPerChord = 4,
    octaveRange = [4, 5],
    maxInterval = 4,
    rhythmStyle = RHYTHM_STYLES.VARIED
  } = config

  const melody = []
  const beatsPerChord = 2 // Each chord gets exactly 2 beats in 4/4 time
  let lastNote = null

  chordProgression.forEach((chord, chordIndex) => {
    const chordNotes = getChordNotes(chord)
    const availableNotes = getNotesInRange(chordNotes, octaveRange[0], octaveRange[1])

    if (!lastNote) {
      lastNote = availableNotes[Math.floor(availableNotes.length / 2)]
    }

    // Generate rhythm pattern for this chord (exactly 2 beats)
    const rhythmPattern = generateRhythmWithRepetition(beatsPerChord, 0.5)

    const chordStartTime = chordIndex * beatsPerChord
    let currentTime = chordStartTime

    rhythmPattern.forEach((duration) => {
      // Filter notes within interval range
      const nearbyNotes = availableNotes.filter(n =>
        Math.abs(n.midi - lastNote.midi) <= maxInterval
      )

      const note = nearbyNotes.length > 0
        ? nearbyNotes[Math.floor(Math.random() * nearbyNotes.length)]
        : availableNotes[Math.floor(Math.random() * availableNotes.length)]

      melody.push({
        ...note,
        duration,
        time: currentTime,
        chord,
        chordIndex
      })
      currentTime += duration
      lastNote = note
    })
  })

  return {
    notes: melody,
    algorithm: GENERATION_ALGORITHMS.NEIGHBOR_MOTION,
    parameters: config
  }
}

export function generateMelodyArpeggiated(chordProgression, config = {}) {
  const {
    octaveRange = [4, 5],
    direction = 'up',
    rhythmStyle = RHYTHM_STYLES.STEADY
  } = config

  const melody = []
  const beatsPerChord = 2 // Each chord gets exactly 2 beats in 4/4 time

  chordProgression.forEach((chord, chordIndex) => {
    const chordNotes = getChordNotes(chord)
    const availableNotes = getNotesInRange(chordNotes, octaveRange[0], octaveRange[1])

    const sortedNotesAsc = [...availableNotes].sort((a, b) => a.midi - b.midi)

    // Generate rhythm pattern for this chord (exactly 2 beats)
    const rhythmPattern = generateRhythmicPattern(beatsPerChord, rhythmStyle)

    const chordStartTime = chordIndex * beatsPerChord
    let currentTime = chordStartTime

    // Choose arpeggio pattern with some variation
    const pattern = Math.random() < 0.3 ? getArpeggioPattern(direction, sortedNotesAsc.length) : null
    let noteIndex = 0

    rhythmPattern.forEach((duration, rhythmIndex) => {
      let note

      if (pattern) {
        // Use the pattern
        const patternIndex = pattern[rhythmIndex % pattern.length]
        note = sortedNotesAsc[patternIndex % sortedNotesAsc.length]
      } else {
        // Standard sequential approach with occasional jumps
        if (direction === 'up') {
          // Sometimes skip a note for interest
          if (Math.random() < 0.2 && sortedNotesAsc.length > 3) {
            noteIndex = (noteIndex + 2) % sortedNotesAsc.length
          }
          note = sortedNotesAsc[noteIndex % sortedNotesAsc.length]
          noteIndex = (noteIndex + 1) % sortedNotesAsc.length
        } else {
          // Down direction
          if (Math.random() < 0.2 && sortedNotesAsc.length > 3) {
            noteIndex = (noteIndex + sortedNotesAsc.length - 2) % sortedNotesAsc.length
          }
          note = sortedNotesAsc[(sortedNotesAsc.length - 1 - noteIndex) % sortedNotesAsc.length]
          noteIndex = (noteIndex + 1) % sortedNotesAsc.length
        }
      }

      melody.push({
        ...note,
        duration,
        time: currentTime,
        chord,
        chordIndex
      })
      currentTime += duration
    })
  })

  return {
    notes: melody,
    algorithm: GENERATION_ALGORITHMS.ARPEGGIATED,
    parameters: config
  }
}

// Helper function to generate interesting arpeggio patterns
function getArpeggioPattern(direction, noteCount) {
  const patterns = {
    // Patterns work with indices
    upDown: [0, 1, 2, 1],  // up then back down
    bounce: [0, 2, 1, 2],  // skip pattern
    zigzag: [0, 2, 1, 3, 2], // alternating jumps
    cascade: [2, 1, 0, 1, 2], // down then up
  }

  const patternKeys = Object.keys(patterns)
  const randomPattern = patterns[patternKeys[Math.floor(Math.random() * patternKeys.length)]]

  // Adjust pattern based on direction
  if (direction === 'down') {
    // Reverse the pattern for down direction
    const maxIdx = Math.max(...randomPattern)
    return randomPattern.map(idx => maxIdx - idx)
  }

  return randomPattern
}

export function generateMelodyMelodicContour(chordProgression, config = {}) {
  const {
    notesPerChord = 4,
    octaveRange = [4, 5],
    contour = 'wave',
    rhythmStyle = RHYTHM_STYLES.VARIED
  } = config

  const melody = []
  const beatsPerChord = 2 // Each chord gets exactly 2 beats in 4/4 time
  const totalBeats = chordProgression.length * beatsPerChord

  let globalNoteIndex = 0

  // Pre-generate all rhythm patterns so we can count total notes
  const allRhythmPatterns = chordProgression.map(() =>
    generateRhythmWithRepetition(beatsPerChord, 0.5)
  )
  const totalNotes = allRhythmPatterns.reduce((sum, pattern) => sum + pattern.length, 0)

  chordProgression.forEach((chord, chordIndex) => {
    const chordNotes = getChordNotes(chord)
    const availableNotes = getNotesInRange(chordNotes, octaveRange[0], octaveRange[1])

    // Use pre-generated rhythm pattern for this chord
    const rhythmPattern = allRhythmPatterns[chordIndex]

    const chordStartTime = chordIndex * beatsPerChord
    let currentTime = chordStartTime

    rhythmPattern.forEach((duration) => {
      const progress = globalNoteIndex / totalNotes

      let targetHeight
      switch (contour) {
        case 'ascending':
          targetHeight = progress
          break
        case 'descending':
          targetHeight = 1 - progress
          break
        case 'arch':
          targetHeight = Math.sin(progress * Math.PI)
          break
        case 'wave':
        default:
          targetHeight = (Math.sin(progress * Math.PI * 2) + 1) / 2
      }

      // Add randomness while staying close to the contour
      const randomVariation = (Math.random() - 0.5) * 0.3
      targetHeight = Math.max(0, Math.min(1, targetHeight + randomVariation))

      const targetIndex = Math.floor(targetHeight * (availableNotes.length - 1))
      const sortedNotes = [...availableNotes].sort((a, b) => a.midi - b.midi)
      const note = sortedNotes[targetIndex]

      melody.push({
        ...note,
        duration,
        time: currentTime,
        chord,
        chordIndex
      })
      currentTime += duration
      globalNoteIndex++
    })
  })

  return {
    notes: melody,
    algorithm: GENERATION_ALGORITHMS.MELODIC_CONTOUR,
    parameters: config
  }
}

// Apply tempo and tempo variation to melody
function applyTempoVariation(melody, tempo = 120, tempoVariation = 0.1) {
  if (tempoVariation === 0) {
    // Just apply tempo scaling
    const tempoMultiplier = 120 / tempo
    melody.forEach(note => {
      note.time *= tempoMultiplier
      note.duration *= tempoMultiplier
    })
    return melody
  }

  // Apply tempo with variation (rubato effect)
  const tempoMultiplier = 120 / tempo
  let cumulativeTime = 0

  melody.forEach((note, index) => {
    // Add subtle variation that creates natural phrasing
    let localTempoMultiplier = tempoMultiplier

    // Slight ritardando at phrase endings (every 8 notes)
    if ((index + 1) % 8 === 0) {
      localTempoMultiplier *= (1 + tempoVariation * 0.5)
    }
    // Slight acceleration at phrase starts
    else if (index % 8 === 0 && index > 0) {
      localTempoMultiplier *= (1 - tempoVariation * 0.3)
    }
    // Random micro-variations
    else {
      const randomVariation = (Math.random() - 0.5) * tempoVariation
      localTempoMultiplier *= (1 + randomVariation)
    }

    note.time = cumulativeTime
    note.duration *= localTempoMultiplier
    cumulativeTime += note.duration
  })

  return melody
}

export function generateMelody(chordProgression, algorithm = GENERATION_ALGORITHMS.CHORD_TONES, config = {}) {
  const generators = {
    [GENERATION_ALGORITHMS.CHORD_TONES]: generateMelodyChordTones,
    [GENERATION_ALGORITHMS.SCALE_BASED]: generateMelodyScaleBased,
    [GENERATION_ALGORITHMS.NEIGHBOR_MOTION]: generateMelodyNeighborMotion,
    [GENERATION_ALGORITHMS.ARPEGGIATED]: generateMelodyArpeggiated,
    [GENERATION_ALGORITHMS.MELODIC_CONTOUR]: generateMelodyMelodicContour
  }

  const generator = generators[algorithm] || generateMelodyChordTones
  const result = generator(chordProgression, config)

  // Randomize initial BPM (80-140 range for variety)
  const baseBPM = 80 + Math.floor(Math.random() * 60)

  // Apply random tempo variation for natural feel (5-15%)
  const tempoVariation = 0.05 + Math.random() * 0.1

  applyTempoVariation(result.notes, 120, tempoVariation)

  return {
    id: Date.now() + Math.random(),
    timestamp: new Date().toISOString(),
    bpm: baseBPM,
    tempoVariation,
    ...result
  }
}
