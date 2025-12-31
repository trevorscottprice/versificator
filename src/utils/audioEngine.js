let audioContext = null
let masterGain = null
let delayNode = null
let delayGain = null
let delayFeedback = null
let currentInstrument = 'piano' // Default instrument

export const INSTRUMENTS = {
  PIANO: 'piano',
  GUITAR: 'guitar',
  BELL: 'bell',
  SYNTH: 'synth',
  ORGAN: 'organ'
}

export function initAudioContext() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)()

    // Create master gain
    masterGain = audioContext.createGain()
    masterGain.gain.value = 0.3

    // Create delay effect (subtle, for depth)
    delayNode = audioContext.createDelay(0.5) // Max 0.5 second delay
    delayNode.delayTime.value = 0.15 // 150ms delay

    delayGain = audioContext.createGain()
    delayGain.gain.value = 0.2 // 20% wet signal

    delayFeedback = audioContext.createGain()
    delayFeedback.gain.value = 0.3 // 30% feedback for subtle echo

    // Connect delay: input -> delay -> delayGain -> output
    //                       -> delayFeedback -> back to delay input
    delayNode.connect(delayGain)
    delayNode.connect(delayFeedback)
    delayFeedback.connect(delayNode)
    delayGain.connect(audioContext.destination)

    // Master gain goes to both direct output and delay
    masterGain.connect(audioContext.destination) // Dry signal
    masterGain.connect(delayNode) // Wet signal through delay
  }
  return audioContext
}

export function setInstrument(instrument) {
  currentInstrument = instrument
}

export function getInstrument() {
  return currentInstrument
}

// Piano: Rich sound with harmonics and body resonance
function createPianoSound(ctx, frequency, duration, startTime, gainNode) {
  const now = ctx.currentTime + startTime
  const oscillators = []

  // More realistic harmonic series - pianos have strong odd AND even harmonics
  // Use more sawtooth for brightness that real pianos have
  const harmonics = [
    { mult: 1, wave: 'sawtooth', gain: 0.5 },      // Fundamental - sawtooth has natural harmonics
    { mult: 2, wave: 'sine', gain: 0.4 },          // Strong 2nd harmonic
    { mult: 3, wave: 'sine', gain: 0.25 },         // 3rd harmonic
    { mult: 4, wave: 'sine', gain: 0.18 },         // 4th harmonic
    { mult: 5, wave: 'sine', gain: 0.12 },         // 5th harmonic
    { mult: 6, wave: 'sine', gain: 0.08 },         // 6th harmonic
    { mult: 7, wave: 'sine', gain: 0.05 },         // 7th harmonic (shimmer)
    { mult: 9, wave: 'sine', gain: 0.03 }          // 9th harmonic (air)
  ]

  // Create filter for piano body resonance
  const bodyFilter = ctx.createBiquadFilter()
  bodyFilter.type = 'peaking'
  bodyFilter.frequency.value = frequency * 2.5  // Resonance peak
  bodyFilter.Q.value = 1.5
  bodyFilter.gain.value = 3  // Boost resonant frequencies

  // High-shelf filter to add brightness
  const brightnessFilter = ctx.createBiquadFilter()
  brightnessFilter.type = 'highshelf'
  brightnessFilter.frequency.value = 2000
  brightnessFilter.gain.value = 2

  // Connect filters in series
  bodyFilter.connect(brightnessFilter)
  brightnessFilter.connect(gainNode)

  harmonics.forEach(({ mult, wave, gain: gainValue }) => {
    const osc = ctx.createOscillator()
    osc.type = wave
    osc.frequency.value = frequency * mult

    const partialGain = ctx.createGain()
    partialGain.gain.value = gainValue

    osc.connect(partialGain)
    partialGain.connect(bodyFilter)
    oscillators.push(osc)
  })

  // Realistic piano envelope: instant hammer strike, immediate decay, long sustain
  gainNode.gain.setValueAtTime(0, now)
  gainNode.gain.linearRampToValueAtTime(0.6, now + 0.002)  // Very fast attack (hammer)
  gainNode.gain.exponentialRampToValueAtTime(0.35, now + 0.05)  // Quick initial decay
  gainNode.gain.exponentialRampToValueAtTime(0.15, now + 0.3)   // Slower decay
  gainNode.gain.exponentialRampToValueAtTime(0.001, now + Math.min(duration, 4))  // Long release

  oscillators.forEach(osc => {
    osc.start(now)
    osc.stop(now + Math.min(duration, 4))
  })

  return oscillators
}

// Guitar: Plucked sound with string harmonics and body resonance
function createGuitarSound(ctx, frequency, duration, startTime, gainNode) {
  const now = ctx.currentTime + startTime
  const oscillators = []

  // Guitar strings have complex harmonic content
  // Mix of triangle (fundamental) and harmonics for realistic tone
  const stringComponents = [
    { mult: 1, wave: 'triangle', gain: 0.5 },     // Fundamental string vibration
    { mult: 2, wave: 'sine', gain: 0.35 },        // 2nd harmonic (octave)
    { mult: 3, wave: 'sine', gain: 0.22 },        // 3rd harmonic (perfect fifth)
    { mult: 4, wave: 'sine', gain: 0.15 },        // 4th harmonic
    { mult: 5, wave: 'sine', gain: 0.1 },         // 5th harmonic
    { mult: 7, wave: 'sine', gain: 0.05 }         // 7th harmonic (brightness)
  ]

  // Create guitar body resonance filter
  const bodyResonance = ctx.createBiquadFilter()
  bodyResonance.type = 'peaking'
  bodyResonance.frequency.value = Math.min(frequency * 3, 800)  // Body cavity resonance
  bodyResonance.Q.value = 2
  bodyResonance.gain.value = 6

  // Dynamic lowpass filter to simulate string damping
  const stringFilter = ctx.createBiquadFilter()
  stringFilter.type = 'lowpass'
  stringFilter.frequency.setValueAtTime(4500, now)
  stringFilter.frequency.exponentialRampToValueAtTime(1500, now + 0.15)  // String loses brightness
  stringFilter.Q.value = 1.5

  // Add slight high-pass to remove muddiness
  const clarityFilter = ctx.createBiquadFilter()
  clarityFilter.type = 'highpass'
  clarityFilter.frequency.value = 100
  clarityFilter.Q.value = 0.7

  // Connect filters: body resonance -> string damping -> clarity -> output
  bodyResonance.connect(stringFilter)
  stringFilter.connect(clarityFilter)
  clarityFilter.connect(gainNode)

  stringComponents.forEach(({ mult, wave, gain: gainValue }) => {
    const osc = ctx.createOscillator()
    osc.type = wave
    osc.frequency.value = frequency * mult

    const partialGain = ctx.createGain()
    partialGain.gain.value = gainValue

    osc.connect(partialGain)
    partialGain.connect(bodyResonance)
    oscillators.push(osc)
  })

  // Pluck envelope: instant attack (pick hits string), very fast decay
  gainNode.gain.setValueAtTime(0, now)
  gainNode.gain.linearRampToValueAtTime(0.7, now + 0.001)  // Instant pluck
  gainNode.gain.exponentialRampToValueAtTime(0.25, now + 0.08)  // Quick initial decay
  gainNode.gain.exponentialRampToValueAtTime(0.001, now + Math.min(duration * 0.6, 1.2))  // Fast fade

  oscillators.forEach(osc => {
    osc.start(now)
    osc.stop(now + Math.min(duration, 1.2))
  })

  return oscillators
}

// Bell: Metallic, shimmering sound
function createBellSound(ctx, frequency, duration, startTime, gainNode) {
  const now = ctx.currentTime + startTime
  const oscillators = []

  // Inharmonic partials for bell-like timbre
  const frequencies = [frequency, frequency * 2.4, frequency * 3.8, frequency * 5.2]
  const gains = [0.4, 0.25, 0.15, 0.08]

  frequencies.forEach((freq, i) => {
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = freq

    const partialGain = ctx.createGain()
    partialGain.gain.value = gains[i]

    osc.connect(partialGain)
    partialGain.connect(gainNode)
    oscillators.push(osc)
  })

  // Bell envelope: quick attack, long sustain and decay
  gainNode.gain.setValueAtTime(0, now)
  gainNode.gain.linearRampToValueAtTime(0.5, now + 0.01)
  gainNode.gain.linearRampToValueAtTime(0.3, now + 0.1)
  gainNode.gain.exponentialRampToValueAtTime(0.001, now + Math.min(duration, 3))

  oscillators.forEach(osc => {
    osc.start(now)
    osc.stop(now + Math.min(duration, 3))
  })

  return oscillators
}

// Synth: Electronic lead sound
function createSynthSound(ctx, frequency, duration, startTime, gainNode) {
  const now = ctx.currentTime + startTime
  const oscillators = []

  // Layered sawtooth waves for rich, fat synth sound
  const osc1 = ctx.createOscillator()
  osc1.type = 'sawtooth'
  osc1.frequency.value = frequency

  const osc2 = ctx.createOscillator()
  osc2.type = 'sawtooth'
  osc2.frequency.value = frequency
  osc2.detune.value = -8 // Slight detune for thickness

  const osc3 = ctx.createOscillator()
  osc3.type = 'square'
  osc3.frequency.value = frequency
  osc3.detune.value = 5 // Another slight detune

  const gain1 = ctx.createGain()
  const gain2 = ctx.createGain()
  const gain3 = ctx.createGain()

  gain1.gain.value = 0.35
  gain2.gain.value = 0.35
  gain3.gain.value = 0.2

  // Filter with aggressive envelope for classic synth sound
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(frequency * 6, now)
  filter.frequency.exponentialRampToValueAtTime(frequency * 1.5, now + 0.15)
  filter.Q.value = 6 // Higher resonance for character

  osc1.connect(gain1)
  osc2.connect(gain2)
  osc3.connect(gain3)
  gain1.connect(filter)
  gain2.connect(filter)
  gain3.connect(filter)
  filter.connect(gainNode)

  // Synth envelope
  gainNode.gain.setValueAtTime(0, now)
  gainNode.gain.linearRampToValueAtTime(0.4, now + 0.01)
  gainNode.gain.linearRampToValueAtTime(0.3, now + 0.05)
  gainNode.gain.exponentialRampToValueAtTime(0.001, now + duration)

  oscillators.push(osc1, osc2, osc3)
  oscillators.forEach(osc => {
    osc.start(now)
    osc.stop(now + duration)
  })

  return oscillators
}

// Organ: Sustained, rich harmonics
function createOrganSound(ctx, frequency, duration, startTime, gainNode) {
  const now = ctx.currentTime + startTime
  const oscillators = []

  // Organ drawbars simulation
  const harmonics = [1, 2, 3, 4, 5, 6, 8]
  const drawbars = [0.5, 0.25, 0.3, 0.2, 0.15, 0.1, 0.08]

  harmonics.forEach((harmonic, i) => {
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = frequency * harmonic

    const partialGain = ctx.createGain()
    partialGain.gain.value = drawbars[i]

    osc.connect(partialGain)
    partialGain.connect(gainNode)
    oscillators.push(osc)
  })

  // Organ envelope: slow attack, full sustain
  gainNode.gain.setValueAtTime(0, now)
  gainNode.gain.linearRampToValueAtTime(0.3, now + 0.05)
  gainNode.gain.setValueAtTime(0.3, now + duration - 0.05)
  gainNode.gain.linearRampToValueAtTime(0.001, now + duration)

  oscillators.forEach(osc => {
    osc.start(now)
    osc.stop(now + duration)
  })

  return oscillators
}

export function playNote(frequency, duration, startTime = 0, instrument = null) {
  const ctx = initAudioContext()
  const now = ctx.currentTime + startTime
  const useInstrument = instrument || currentInstrument

  const gainNode = ctx.createGain()
  gainNode.connect(masterGain)

  let oscillators
  switch (useInstrument) {
    case INSTRUMENTS.PIANO:
      oscillators = createPianoSound(ctx, frequency, duration, startTime, gainNode)
      break
    case INSTRUMENTS.GUITAR:
      oscillators = createGuitarSound(ctx, frequency, duration, startTime, gainNode)
      break
    case INSTRUMENTS.BELL:
      oscillators = createBellSound(ctx, frequency, duration, startTime, gainNode)
      break
    case INSTRUMENTS.SYNTH:
      oscillators = createSynthSound(ctx, frequency, duration, startTime, gainNode)
      break
    case INSTRUMENTS.ORGAN:
      oscillators = createOrganSound(ctx, frequency, duration, startTime, gainNode)
      break
    default:
      oscillators = createPianoSound(ctx, frequency, duration, startTime, gainNode)
  }

  // Return all oscillators so they can be tracked and stopped
  return oscillators
}

export function midiToFrequency(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12)
}

export function playMelody(melody, onNotePlay = null, onComplete = null, loop = false, loopState = null) {
  const ctx = initAudioContext()

  if (!melody || !melody.notes || melody.notes.length === 0) {
    if (onComplete) onComplete()
    return []
  }

  // If looping, track state
  if (loop && !loopState) {
    loopState = {
      shouldContinue: true,
      oscillators: [],
      timeouts: []
    }
  }

  const oscillators = []
  const timeouts = []

  melody.notes.forEach((note, index) => {
    const frequency = midiToFrequency(note.midi)
    const startTime = note.time
    const duration = note.duration

    const oscs = playNote(frequency, duration, startTime)
    // playNote now returns an array of oscillators
    oscillators.push(...oscs)

    if (onNotePlay) {
      const timeout = setTimeout(() => {
        if (!loop || loopState.shouldContinue) {
          onNotePlay(index, note)
        }
      }, startTime * 1000)
      timeouts.push(timeout)
    }
  })

  const totalDuration = melody.notes[melody.notes.length - 1].time +
                        melody.notes[melody.notes.length - 1].duration

  // Store oscillators and timeouts in loop state
  if (loop && loopState) {
    loopState.oscillators.push(...oscillators)
    loopState.timeouts.push(...timeouts)
  }

  // Schedule next iteration or completion
  const completionTimeout = setTimeout(() => {
    if (loop && loopState && loopState.shouldContinue) {
      // Schedule next loop iteration
      playMelody(melody, onNotePlay, onComplete, true, loopState)
    } else if (onComplete) {
      onComplete()
    }
  }, totalDuration * 1000)

  if (loop && loopState) {
    loopState.timeouts.push(completionTimeout)
  }

  return loop ? loopState : oscillators
}

export function stopAllOscillators(oscillatorsOrLoopState) {
  const ctx = initAudioContext()

  // Check if this is a loop state object
  if (oscillatorsOrLoopState && oscillatorsOrLoopState.shouldContinue !== undefined) {
    const loopState = oscillatorsOrLoopState
    loopState.shouldContinue = false

    // Clear all timeouts
    if (loopState.timeouts) {
      loopState.timeouts.forEach(timeout => clearTimeout(timeout))
      loopState.timeouts = []
    }

    // Stop all oscillators
    if (loopState.oscillators) {
      loopState.oscillators.forEach(osc => {
        try {
          osc.stop(ctx.currentTime)
        } catch (e) {
          // Already stopped
        }
      })
      loopState.oscillators = []
    }
  } else if (Array.isArray(oscillatorsOrLoopState)) {
    // Handle regular array of oscillators
    oscillatorsOrLoopState.forEach(osc => {
      try {
        osc.stop(ctx.currentTime)
      } catch (e) {
        // Already stopped
      }
    })
  }
}

export function playChord(chordNotes, duration = 1.0, startTime = 0, instrument = null) {
  const ctx = initAudioContext()
  const useInstrument = instrument || currentInstrument
  const oscillators = []

  // Create a warm, filtered gain node for chord accompaniment
  const chordGain = ctx.createGain()
  chordGain.gain.value = 0.25 // Quieter than melody

  // Add low-pass filter for warm, background sound
  const chordFilter = ctx.createBiquadFilter()
  chordFilter.type = 'lowpass'
  chordFilter.frequency.value = 1200 // Roll off highs
  chordFilter.Q.value = 0.7 // Gentle slope

  // Connect: chord notes -> filter -> gain -> master
  chordFilter.connect(chordGain)
  chordGain.connect(masterGain)

  chordNotes.forEach((note) => {
    const frequency = midiToFrequency(note.midi)
    const now = ctx.currentTime + startTime

    // Create simple sine wave oscillators for chords (not full instrument)
    const osc = ctx.createOscillator()
    osc.type = 'sine' // Pure sine for clean, unobtrusive chords
    osc.frequency.value = frequency

    const noteGain = ctx.createGain()

    // Gentle envelope for chords
    noteGain.gain.setValueAtTime(0, now)
    noteGain.gain.linearRampToValueAtTime(0.3, now + 0.05) // Slow attack
    noteGain.gain.setValueAtTime(0.3, now + duration - 0.1)
    noteGain.gain.linearRampToValueAtTime(0.001, now + duration)

    osc.connect(noteGain)
    noteGain.connect(chordFilter)

    osc.start(now)
    osc.stop(now + duration)
    oscillators.push(osc)
  })

  return oscillators
}

// Play melody with bass line
export function playMelodyWithBass(melody, bass, onNotePlay = null, onComplete = null, loop = false, loopState = null) {
  const ctx = initAudioContext()

  if (!melody || !melody.notes || melody.notes.length === 0) {
    if (onComplete) onComplete()
    return { melodyOscillators: [], bassOscillators: [] }
  }

  // If looping, track state
  if (loop && !loopState) {
    loopState = {
      shouldContinue: true,
      oscillators: [],
      timeouts: []
    }
  }

  const melodyOscillators = []
  const bassOscillators = []
  const timeouts = []

  // Play melody notes
  melody.notes.forEach((note, index) => {
    const frequency = midiToFrequency(note.midi)
    const startTime = note.time
    const duration = note.duration

    const oscs = playNote(frequency, duration, startTime)
    melodyOscillators.push(...oscs)

    if (onNotePlay) {
      const timeout = setTimeout(() => {
        if (!loop || loopState.shouldContinue) {
          onNotePlay(index, note)
        }
      }, startTime * 1000)
      timeouts.push(timeout)
    }
  })

  // Play bass notes if provided
  if (bass && bass.notes && bass.notes.length > 0) {
    bass.notes.forEach((note) => {
      const frequency = midiToFrequency(note.midi)
      const startTime = note.time
      const duration = note.duration

      // Use a simpler, deeper sound for bass
      const oscs = playNote(frequency, duration, startTime, INSTRUMENTS.SYNTH)
      bassOscillators.push(...oscs)
    })
  }

  const totalDuration = melody.notes[melody.notes.length - 1].time +
                        melody.notes[melody.notes.length - 1].duration

  // Store oscillators and timeouts in loop state
  if (loop && loopState) {
    loopState.oscillators.push(...melodyOscillators, ...bassOscillators)
    loopState.timeouts.push(...timeouts)
  }

  // Schedule next iteration or completion
  const completionTimeout = setTimeout(() => {
    if (loop && loopState && loopState.shouldContinue) {
      // Schedule next loop iteration
      playMelodyWithBass(melody, bass, onNotePlay, onComplete, true, loopState)
    } else if (onComplete) {
      onComplete()
    }
  }, totalDuration * 1000)

  if (loop && loopState) {
    loopState.timeouts.push(completionTimeout)
  }

  return loop ? loopState : { melodyOscillators, bassOscillators }
}

// Play melody with bass and chord accompaniment
export function playMelodyWithBassAndChords(melody, bass, onNotePlay = null, onComplete = null, loop = false, loopState = null) {
  const ctx = initAudioContext()

  if (!melody || !melody.notes || melody.notes.length === 0) {
    if (onComplete) onComplete()
    return { melodyOscillators: [], bassOscillators: [], chordOscillators: [] }
  }

  // If looping, track state
  if (loop && !loopState) {
    loopState = {
      shouldContinue: true,
      oscillators: [],
      timeouts: []
    }
  }

  const melodyOscillators = []
  const bassOscillators = []
  const chordOscillators = []
  const timeouts = []

  // Play melody notes
  melody.notes.forEach((note, index) => {
    const frequency = midiToFrequency(note.midi)
    const startTime = note.time
    const duration = note.duration

    const oscs = playNote(frequency, duration, startTime)
    melodyOscillators.push(...oscs)

    if (onNotePlay) {
      const timeout = setTimeout(() => {
        if (!loop || loopState.shouldContinue) {
          onNotePlay(index, note)
        }
      }, startTime * 1000)
      timeouts.push(timeout)
    }
  })

  // Play bass notes if provided
  if (bass && bass.notes && bass.notes.length > 0) {
    bass.notes.forEach((note) => {
      const frequency = midiToFrequency(note.midi)
      const startTime = note.time
      const duration = note.duration

      // Use a simpler, deeper sound for bass
      const oscs = playNote(frequency, duration, startTime, INSTRUMENTS.SYNTH)
      bassOscillators.push(...oscs)
    })
  }

  // Play chords - group notes by chord position and play each chord
  const chordTimings = []
  let currentChordIndex = null
  let chordStartTime = 0

  melody.notes.forEach((note, index) => {
    if (note.chordIndex !== currentChordIndex) {
      if (currentChordIndex !== null && chordTimings.length > 0) {
        chordTimings[chordTimings.length - 1].duration = note.time - chordStartTime
      }
      currentChordIndex = note.chordIndex
      chordStartTime = note.time
      chordTimings.push({
        chord: note.chord,
        startTime: chordStartTime,
        duration: 0
      })
    }
  })

  // Set duration for last chord
  if (chordTimings.length > 0) {
    const lastNote = melody.notes[melody.notes.length - 1]
    chordTimings[chordTimings.length - 1].duration =
      (lastNote.time + lastNote.duration) - chordTimings[chordTimings.length - 1].startTime
  }

  // Play each chord
  chordTimings.forEach(({ chord, startTime, duration }) => {
    // Import getChordNotes dynamically to avoid circular dependency
    import('./musicTheory.js').then(({ getChordNotes, noteToMidi }) => {
      if (!loop || loopState.shouldContinue) {
        const chordNoteNames = getChordNotes(chord)
        const chordNotes = chordNoteNames.map(note => ({
          note,
          midi: noteToMidi(note, 3) // Play chords in lower octave
        }))

        const oscs = playChord(chordNotes, duration, startTime)
        chordOscillators.push(...oscs)
        if (loop && loopState) {
          loopState.oscillators.push(...oscs)
        }
      }
    })
  })

  const totalDuration = melody.notes[melody.notes.length - 1].time +
                        melody.notes[melody.notes.length - 1].duration

  // Store oscillators and timeouts in loop state
  if (loop && loopState) {
    loopState.oscillators.push(...melodyOscillators, ...bassOscillators)
    loopState.timeouts.push(...timeouts)
  }

  // Schedule next iteration or completion
  const completionTimeout = setTimeout(() => {
    if (loop && loopState && loopState.shouldContinue) {
      // Schedule next loop iteration
      playMelodyWithBassAndChords(melody, bass, onNotePlay, onComplete, true, loopState)
    } else if (onComplete) {
      onComplete()
    }
  }, totalDuration * 1000)

  if (loop && loopState) {
    loopState.timeouts.push(completionTimeout)
  }

  return loop ? loopState : { melodyOscillators, bassOscillators, chordOscillators }
}

export function playMelodyWithChords(melody, chordProgression, onNotePlay = null, onComplete = null, loop = false, loopState = null) {
  const ctx = initAudioContext()

  if (!melody || !melody.notes || melody.notes.length === 0) {
    if (onComplete) onComplete()
    return { melodyOscillators: [], chordOscillators: [] }
  }

  // If looping, track state
  if (loop && !loopState) {
    loopState = {
      shouldContinue: true,
      oscillators: [],
      timeouts: []
    }
  }

  const melodyOscillators = []
  const chordOscillators = []
  const timeouts = []

  // Play melody notes
  melody.notes.forEach((note, index) => {
    const frequency = midiToFrequency(note.midi)
    const startTime = note.time
    const duration = note.duration

    const oscs = playNote(frequency, duration, startTime)
    // playNote now returns an array of oscillators
    melodyOscillators.push(...oscs)

    if (onNotePlay) {
      const timeout = setTimeout(() => {
        if (!loop || loopState.shouldContinue) {
          onNotePlay(index, note)
        }
      }, startTime * 1000)
      timeouts.push(timeout)
    }
  })

  // Play chords - group notes by chord position and play each chord
  const chordTimings = []
  let currentChordIndex = null
  let chordStartTime = 0

  melody.notes.forEach((note, index) => {
    if (note.chordIndex !== currentChordIndex) {
      if (currentChordIndex !== null && chordTimings.length > 0) {
        chordTimings[chordTimings.length - 1].duration = note.time - chordStartTime
      }
      currentChordIndex = note.chordIndex
      chordStartTime = note.time
      chordTimings.push({
        chord: note.chord,
        startTime: chordStartTime,
        duration: 0
      })
    }
  })

  // Set duration for last chord
  if (chordTimings.length > 0) {
    const lastNote = melody.notes[melody.notes.length - 1]
    chordTimings[chordTimings.length - 1].duration =
      (lastNote.time + lastNote.duration) - chordTimings[chordTimings.length - 1].startTime
  }

  // Play each chord
  chordTimings.forEach(({ chord, startTime, duration }) => {
    // Import getChordNotes dynamically to avoid circular dependency
    import('./musicTheory.js').then(({ getChordNotes, noteToMidi }) => {
      if (!loop || loopState.shouldContinue) {
        const chordNoteNames = getChordNotes(chord)
        const chordNotes = chordNoteNames.map(note => ({
          note,
          midi: noteToMidi(note, 3) // Play chords in lower octave
        }))

        const oscs = playChord(chordNotes, duration, startTime)
        chordOscillators.push(...oscs)
        if (loop && loopState) {
          loopState.oscillators.push(...oscs)
        }
      }
    })
  })

  const totalDuration = melody.notes[melody.notes.length - 1].time +
                        melody.notes[melody.notes.length - 1].duration

  // Store oscillators and timeouts in loop state
  if (loop && loopState) {
    loopState.oscillators.push(...melodyOscillators)
    loopState.timeouts.push(...timeouts)
  }

  // Schedule next iteration or completion
  const completionTimeout = setTimeout(() => {
    if (loop && loopState && loopState.shouldContinue) {
      // Schedule next loop iteration
      playMelodyWithChords(melody, chordProgression, onNotePlay, onComplete, true, loopState)
    } else if (onComplete) {
      onComplete()
    }
  }, totalDuration * 1000)

  if (loop && loopState) {
    loopState.timeouts.push(completionTimeout)
  }

  return loop ? loopState : { melodyOscillators, chordOscillators }
}

export function setMasterVolume(volume) {
  if (masterGain) {
    masterGain.gain.value = Math.max(0, Math.min(1, volume))
  }
}
