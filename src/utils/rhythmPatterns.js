// Rhythmic pattern generation utilities

export const RHYTHM_STYLES = {
  VARIED: 'varied',
  STEADY: 'steady',
  SYNCOPATED: 'syncopated',
  LONG_SHORT: 'long_short',
  DOTTED: 'dotted'
}

// Common note durations (in beats)
const EIGHTH = 0.5
const QUARTER = 1.0
const DOTTED_QUARTER = 1.5
const HALF = 2.0
const WHOLE = 4.0

export function generateRhythmicPattern(totalBeats, style = RHYTHM_STYLES.VARIED) {
  switch (style) {
    case RHYTHM_STYLES.STEADY:
      return generateSteadyRhythm(totalBeats)
    case RHYTHM_STYLES.SYNCOPATED:
      return generateSyncopatedRhythm(totalBeats)
    case RHYTHM_STYLES.LONG_SHORT:
      return generateLongShortRhythm(totalBeats)
    case RHYTHM_STYLES.DOTTED:
      return generateDottedRhythm(totalBeats)
    case RHYTHM_STYLES.VARIED:
    default:
      return generateVariedRhythm(totalBeats)
  }
}

function generateSteadyRhythm(totalBeats) {
  const pattern = []
  for (let i = 0; i < totalBeats * 2; i++) {
    pattern.push(EIGHTH)
  }
  return pattern
}

function generateVariedRhythm(totalBeats) {
  const pattern = []
  const durations = [EIGHTH, EIGHTH, QUARTER, QUARTER, DOTTED_QUARTER]
  const weights = [2, 2, 3, 3, 1]

  let currentBeat = 0
  while (currentBeat < totalBeats) {
    const duration = weightedRandom(durations, weights)
    if (currentBeat + duration <= totalBeats) {
      pattern.push(duration)
      currentBeat += duration
    } else {
      // Fill remaining space
      pattern.push(totalBeats - currentBeat)
      break
    }
  }

  return pattern
}

function generateSyncopatedRhythm(totalBeats) {
  const pattern = []
  let currentBeat = 0

  while (currentBeat < totalBeats) {
    const rand = Math.random()
    let duration

    if (currentBeat % 1 === 0) {
      // On beat - sometimes skip or play short
      duration = rand < 0.3 ? EIGHTH : QUARTER
    } else {
      // Off beat - play longer notes
      duration = rand < 0.5 ? QUARTER : EIGHTH
    }

    if (currentBeat + duration <= totalBeats) {
      pattern.push(duration)
      currentBeat += duration
    } else {
      pattern.push(totalBeats - currentBeat)
      break
    }
  }

  return pattern
}

function generateLongShortRhythm(totalBeats) {
  const pattern = []
  const longShortPattern = [DOTTED_QUARTER, EIGHTH, QUARTER, QUARTER]

  let currentBeat = 0
  let patternIndex = 0

  while (currentBeat < totalBeats) {
    const duration = longShortPattern[patternIndex % longShortPattern.length]
    if (currentBeat + duration <= totalBeats) {
      pattern.push(duration)
      currentBeat += duration
      patternIndex++
    } else {
      pattern.push(totalBeats - currentBeat)
      break
    }
  }

  return pattern
}

function generateDottedRhythm(totalBeats) {
  const pattern = []
  const dottedPattern = [DOTTED_QUARTER, EIGHTH]

  let currentBeat = 0
  let patternIndex = 0

  while (currentBeat < totalBeats) {
    const duration = dottedPattern[patternIndex % dottedPattern.length]
    if (currentBeat + duration <= totalBeats) {
      pattern.push(duration)
      currentBeat += duration
      patternIndex++
    } else {
      pattern.push(totalBeats - currentBeat)
      break
    }
  }

  return pattern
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

// Generate rhythm with controlled repetition for pattern creation
export function generateRhythmWithRepetition(totalBeats, repetitionProbability = 0.5) {
  const pattern = []
  const durations = [EIGHTH, EIGHTH, QUARTER, QUARTER, DOTTED_QUARTER]
  const weights = [2, 2, 3, 3, 1]

  let currentBeat = 0
  let lastPattern = []

  while (currentBeat < totalBeats) {
    const remainingBeats = totalBeats - currentBeat

    // If very little space left, just fill it
    if (remainingBeats <= EIGHTH) {
      pattern.push(remainingBeats)
      break
    }

    // Decide whether to repeat last pattern
    if (lastPattern.length > 0 && Math.random() < repetitionProbability) {
      // Try to fit the pattern
      const patternDuration = lastPattern.reduce((sum, d) => sum + d, 0)
      if (currentBeat + patternDuration <= totalBeats) {
        pattern.push(...lastPattern)
        currentBeat += patternDuration
        continue
      }
    }

    // Generate new mini-pattern (2-4 notes)
    const miniPattern = []
    const miniPatternLength = Math.floor(Math.random() * 3) + 2
    let miniDuration = 0

    for (let i = 0; i < miniPatternLength && currentBeat + miniDuration < totalBeats; i++) {
      const duration = weightedRandom(durations, weights)
      if (currentBeat + miniDuration + duration <= totalBeats) {
        miniPattern.push(duration)
        miniDuration += duration
      }
    }

    if (miniPattern.length > 0) {
      pattern.push(...miniPattern)
      currentBeat += miniDuration
      lastPattern = miniPattern
    } else {
      // Can't fit any standard durations, fill remaining space
      const remaining = totalBeats - currentBeat
      if (remaining > 0) {
        pattern.push(remaining)
      }
      break
    }
  }

  // Safety check: ensure we filled exactly totalBeats
  const totalDuration = pattern.reduce((sum, d) => sum + d, 0)
  if (Math.abs(totalDuration - totalBeats) > 0.001) {
    // Adjust last note to fill exactly
    const diff = totalBeats - totalDuration
    if (pattern.length > 0) {
      pattern[pattern.length - 1] += diff
    }
  }

  return pattern
}
