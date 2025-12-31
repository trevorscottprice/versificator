// Pattern detection and analysis for melodies

// Detect repeated pitch sequences (motifs)
export function detectPitchPatterns(notes, minLength = 3, maxLength = 6) {
  const patterns = []
  const pitchSequence = notes.map(n => n.midi)

  for (let length = minLength; length <= Math.min(maxLength, pitchSequence.length / 2); length++) {
    for (let i = 0; i <= pitchSequence.length - length; i++) {
      const pattern = pitchSequence.slice(i, i + length)

      // Look for repetitions of this pattern
      let repetitions = 0
      for (let j = i + length; j <= pitchSequence.length - length; j++) {
        const candidate = pitchSequence.slice(j, j + length)
        if (arraysEqual(pattern, candidate)) {
          repetitions++
        }
      }

      if (repetitions > 0) {
        patterns.push({
          pattern,
          length,
          repetitions,
          startIndex: i
        })
      }
    }
  }

  // Return unique patterns sorted by repetitions
  return deduplicatePatterns(patterns)
}

// Detect repeated rhythm patterns
export function detectRhythmPatterns(notes, minLength = 3, maxLength = 6) {
  const patterns = []
  const rhythmSequence = notes.map(n => Math.round(n.duration * 10) / 10) // Round to nearest 0.1

  for (let length = minLength; length <= Math.min(maxLength, rhythmSequence.length / 2); length++) {
    for (let i = 0; i <= rhythmSequence.length - length; i++) {
      const pattern = rhythmSequence.slice(i, i + length)

      let repetitions = 0
      for (let j = i + length; j <= rhythmSequence.length - length; j++) {
        const candidate = rhythmSequence.slice(j, j + length)
        if (arraysEqual(pattern, candidate)) {
          repetitions++
        }
      }

      if (repetitions > 0) {
        patterns.push({
          pattern,
          length,
          repetitions,
          startIndex: i
        })
      }
    }
  }

  return deduplicatePatterns(patterns)
}

// Detect pitch + rhythm combined patterns (the most musical)
export function detectCombinedPatterns(notes, minLength = 3, maxLength = 5) {
  const patterns = []
  const combinedSequence = notes.map(n => ({
    pitch: n.midi,
    rhythm: Math.round(n.duration * 10) / 10
  }))

  for (let length = minLength; length <= Math.min(maxLength, combinedSequence.length / 2); length++) {
    for (let i = 0; i <= combinedSequence.length - length; i++) {
      const pattern = combinedSequence.slice(i, i + length)

      let repetitions = 0
      let positions = [i]

      for (let j = i + length; j <= combinedSequence.length - length; j++) {
        const candidate = combinedSequence.slice(j, j + length)
        if (combinedPatternsEqual(pattern, candidate)) {
          repetitions++
          positions.push(j)
        }
      }

      if (repetitions > 0) {
        patterns.push({
          pattern: pattern.map(p => `${p.pitch}:${p.rhythm}`),
          length,
          repetitions,
          startIndex: i,
          positions
        })
      }
    }
  }

  return deduplicateCombinedPatterns(patterns)
}

// Detect intervallic patterns (melodic shapes)
export function detectIntervallicPatterns(notes, minLength = 3) {
  const patterns = []
  const intervals = []

  for (let i = 1; i < notes.length; i++) {
    intervals.push(notes[i].midi - notes[i-1].midi)
  }

  for (let length = minLength; length <= Math.min(5, intervals.length / 2); length++) {
    for (let i = 0; i <= intervals.length - length; i++) {
      const pattern = intervals.slice(i, i + length)

      let repetitions = 0
      for (let j = i + length; j <= intervals.length - length; j++) {
        const candidate = intervals.slice(j, j + length)
        if (arraysEqual(pattern, candidate)) {
          repetitions++
        }
      }

      if (repetitions > 0) {
        patterns.push({
          pattern,
          length,
          repetitions,
          startIndex: i,
          type: 'intervallic'
        })
      }
    }
  }

  return deduplicatePatterns(patterns)
}

// Calculate pattern score for a melody
export function calculatePatternScore(notes) {
  if (!notes || notes.length < 6) return 0

  const pitchPatterns = detectPitchPatterns(notes)
  const rhythmPatterns = detectRhythmPatterns(notes)
  const combinedPatterns = detectCombinedPatterns(notes)
  const intervallicPatterns = detectIntervallicPatterns(notes)

  let score = 0

  // Combined patterns are worth the most (pitch + rhythm repetition)
  combinedPatterns.forEach(p => {
    score += p.repetitions * p.length * 3
  })

  // Pitch patterns
  pitchPatterns.forEach(p => {
    score += p.repetitions * p.length * 2
  })

  // Rhythm patterns
  rhythmPatterns.forEach(p => {
    score += p.repetitions * p.length * 2
  })

  // Intervallic patterns (melodic shape repetition)
  intervallicPatterns.forEach(p => {
    score += p.repetitions * p.length * 1.5
  })

  // Normalize by melody length
  const normalizedScore = score / notes.length

  return {
    score: normalizedScore,
    pitchPatternCount: pitchPatterns.length,
    rhythmPatternCount: rhythmPatterns.length,
    combinedPatternCount: combinedPatterns.length,
    intervallicPatternCount: intervallicPatterns.length,
    totalRepetitions:
      pitchPatterns.reduce((sum, p) => sum + p.repetitions, 0) +
      rhythmPatterns.reduce((sum, p) => sum + p.repetitions, 0) +
      combinedPatterns.reduce((sum, p) => sum + p.repetitions, 0)
  }
}

// Helper functions
function arraysEqual(a, b) {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (Math.abs(a[i] - b[i]) > 0.01) return false
  }
  return true
}

function combinedPatternsEqual(a, b) {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (a[i].pitch !== b[i].pitch || Math.abs(a[i].rhythm - b[i].rhythm) > 0.01) {
      return false
    }
  }
  return true
}

function deduplicatePatterns(patterns) {
  const seen = new Set()
  const unique = []

  patterns.forEach(p => {
    const key = p.pattern.join(',') + '_' + p.repetitions
    if (!seen.has(key)) {
      seen.add(key)
      unique.push(p)
    }
  })

  return unique.sort((a, b) => {
    const scoreA = a.repetitions * a.length
    const scoreB = b.repetitions * b.length
    return scoreB - scoreA
  })
}

function deduplicateCombinedPatterns(patterns) {
  const seen = new Set()
  const unique = []

  patterns.forEach(p => {
    const key = p.pattern.join('|')
    if (!seen.has(key)) {
      seen.add(key)
      unique.push(p)
    }
  })

  return unique.sort((a, b) => {
    const scoreA = a.repetitions * a.length
    const scoreB = b.repetitions * b.length
    return scoreB - scoreA
  })
}

// Analyze rhythmic variety
export function analyzeRhythmicVariety(notes) {
  const durations = notes.map(n => Math.round(n.duration * 10) / 10)
  const uniqueDurations = new Set(durations)

  return {
    uniqueRhythms: uniqueDurations.size,
    varietyScore: uniqueDurations.size / durations.length,
    mostCommonDuration: findMostCommon(durations)
  }
}

function findMostCommon(arr) {
  const counts = {}
  let maxCount = 0
  let mostCommon = arr[0]

  arr.forEach(val => {
    counts[val] = (counts[val] || 0) + 1
    if (counts[val] > maxCount) {
      maxCount = counts[val]
      mostCommon = val
    }
  })

  return mostCommon
}
