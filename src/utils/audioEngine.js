import { getChordNotes, noteToMidi } from './musicTheory.js'
import {
  SAMPLED_INSTRUMENTS,
  isSampledInstrument,
  getRealtimeSampledInstrument,
  getLoadedSampledInstance,
  createOfflineSampledInstrument,
  startSampledNote,
  stopAllSampled
} from './sampledInstruments.js'

let audioContext = null
let masterGain = null
let currentInstrument = 'piano' // Default instrument

export const INSTRUMENTS = {
  PIANO: 'piano',
  GUITAR: 'guitar',
  BELL: 'bell',
  SYNTH: 'synth',
  ORGAN: 'organ'
}

// Builds the master-gain + subtle delay output chain in the given context and
// returns the master gain node. Shared by the realtime context and the offline
// renderer so exported audio matches what playback sounds like.
function buildOutputChain(ctx) {
  // Create master gain
  const master = ctx.createGain()
  master.gain.value = 0.3

  // Create delay effect (subtle, for depth)
  const delayNode = ctx.createDelay(0.5) // Max 0.5 second delay
  delayNode.delayTime.value = 0.15 // 150ms delay

  const delayGain = ctx.createGain()
  delayGain.gain.value = 0.2 // 20% wet signal

  const delayFeedback = ctx.createGain()
  delayFeedback.gain.value = 0.3 // 30% feedback for subtle echo

  // Connect delay: input -> delay -> delayGain -> output
  //                       -> delayFeedback -> back to delay input
  delayNode.connect(delayGain)
  delayNode.connect(delayFeedback)
  delayFeedback.connect(delayNode)
  delayGain.connect(ctx.destination)

  // Master gain goes to both direct output and delay
  master.connect(ctx.destination) // Dry signal
  master.connect(delayNode) // Wet signal through delay

  return master
}

export function initAudioContext() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)()
    masterGain = buildOutputChain(audioContext)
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

// Schedules a single note into the given context, routed to `destination`.
// Works with both the realtime AudioContext and an OfflineAudioContext since
// the instrument sound functions schedule relative to ctx.currentTime.
function scheduleNote(ctx, destination, frequency, duration, startTime, instrument) {
  // Sampled instruments are played via smplr rather than built from oscillators.
  // The instance must already be loaded (callers preload before playback); if it
  // isn't ready yet we fall through to the synth piano so playback isn't silent.
  if (isSampledInstrument(instrument)) {
    const instance = getLoadedSampledInstance(instrument)
    if (instance) {
      startSampledNote(instance, frequencyToMidi(frequency), duration, ctx.currentTime + startTime)
      return [] // smplr manages its own voices; nothing to track/stop here
    }
    instrument = INSTRUMENTS.PIANO
  }

  const gainNode = ctx.createGain()
  gainNode.connect(destination)

  let oscillators
  switch (instrument) {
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

export function playNote(frequency, duration, startTime = 0, instrument = null) {
  const ctx = initAudioContext()
  const useInstrument = instrument || currentInstrument
  return scheduleNote(ctx, masterGain, frequency, duration, startTime, useInstrument)
}

export function midiToFrequency(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12)
}

// Inverse of midiToFrequency. Exact for frequencies produced from MIDI numbers
// (which is all of them here), used to feed sampled instruments that take MIDI.
export function frequencyToMidi(frequency) {
  return Math.round(69 + 12 * Math.log2(frequency / 440))
}

// The bass voice paired with a given melody instrument. Sampled melodies get a
// sampled (electric) bass so the whole mix is recorded samples; synth melodies
// keep the original synthesized bass. Keeps the "sampled" and "synth" worlds
// internally consistent without adding a separate bass selector.
function bassInstrumentFor(melodyInstrument) {
  return isSampledInstrument(melodyInstrument)
    ? SAMPLED_INSTRUMENTS.BASS_SAMPLED
    : INSTRUMENTS.SYNTH
}

// Ensures a sampled instrument's samples are loaded before playback. A no-op
// (resolved immediately) for synth instruments. UI awaits this so the first
// note of a sampled melody isn't dropped while samples are still downloading.
export async function preloadInstrument(instrument) {
  if (!isSampledInstrument(instrument)) return
  const ctx = initAudioContext()
  await getRealtimeSampledInstrument(instrument, ctx, masterGain)
}

// Whether an instrument can play immediately. Synth instruments are always
// ready; sampled instruments are ready only once their samples have loaded.
export function isInstrumentReady(instrument) {
  if (!isSampledInstrument(instrument)) return true
  return getLoadedSampledInstance(instrument) !== null
}

// Preloads every sampled voice a playback will use: the melody instrument and,
// when the bass line will play, its paired bass voice. UI awaits this before
// starting so no voice is still downloading when the scheduler runs.
export async function preloadPlayback(melodyInstrument, useBass = false) {
  const instruments = [melodyInstrument]
  if (useBass) instruments.push(bassInstrumentFor(melodyInstrument))
  await Promise.all(instruments.map(preloadInstrument))
}

// Whether a full playback (melody + optional bass) can start immediately.
export function isPlaybackReady(melodyInstrument, useBass = false) {
  if (!isInstrumentReady(melodyInstrument)) return false
  if (useBass && !isInstrumentReady(bassInstrumentFor(melodyInstrument))) return false
  return true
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

  // Cut any ringing sampled notes (smplr voices aren't tracked in the arrays
  // below). Harmless no-op when no sampled instrument has been used.
  stopAllSampled()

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

// Schedules a chord into the given context, routed to `destination`.
// Shared by realtime playback and the offline renderer.
function scheduleChord(ctx, destination, chordNotes, duration, startTime) {
  const oscillators = []

  // Create a warm, filtered gain node for chord accompaniment
  const chordGain = ctx.createGain()
  chordGain.gain.value = 0.25 // Quieter than melody

  // Add low-pass filter for warm, background sound
  const chordFilter = ctx.createBiquadFilter()
  chordFilter.type = 'lowpass'
  chordFilter.frequency.value = 1200 // Roll off highs
  chordFilter.Q.value = 0.7 // Gentle slope

  // Connect: chord notes -> filter -> gain -> destination
  chordFilter.connect(chordGain)
  chordGain.connect(destination)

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

export function playChord(chordNotes, duration = 1.0, startTime = 0) {
  const ctx = initAudioContext()
  return scheduleChord(ctx, masterGain, chordNotes, duration, startTime)
}

// Groups melody notes by chordIndex and computes {chord, startTime, duration}
// timings so the chord accompaniment spans each chord's run of notes.
function computeChordTimings(notes) {
  const chordTimings = []
  let currentChordIndex = null
  let chordStartTime = 0

  notes.forEach((note) => {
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
    const lastNote = notes[notes.length - 1]
    chordTimings[chordTimings.length - 1].duration =
      (lastNote.time + lastNote.duration) - chordTimings[chordTimings.length - 1].startTime
  }

  return chordTimings
}

// Resolves a chord name to playable note objects in the accompaniment octave.
function chordToNotes(chord) {
  return getChordNotes(chord).map(note => ({
    note,
    midi: noteToMidi(note, 3) // Play chords in lower octave
  }))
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

      // Bass uses the sampled bass when the melody is sampled, else synth bass.
      const oscs = playNote(frequency, duration, startTime, bassInstrumentFor(currentInstrument))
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

      // Bass uses the sampled bass when the melody is sampled, else synth bass.
      const oscs = playNote(frequency, duration, startTime, bassInstrumentFor(currentInstrument))
      bassOscillators.push(...oscs)
    })
  }

  // Play chords - group notes by chord position and play each chord
  computeChordTimings(melody.notes).forEach(({ chord, startTime, duration }) => {
    if (!loop || loopState.shouldContinue) {
      const oscs = playChord(chordToNotes(chord), duration, startTime)
      chordOscillators.push(...oscs)
      if (loop && loopState) {
        loopState.oscillators.push(...oscs)
      }
    }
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
  computeChordTimings(melody.notes).forEach(({ chord, startTime, duration }) => {
    if (!loop || loopState.shouldContinue) {
      const oscs = playChord(chordToNotes(chord), duration, startTime)
      chordOscillators.push(...oscs)
      if (loop && loopState) {
        loopState.oscillators.push(...oscs)
      }
    }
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

// ---------------------------------------------------------------------------
// WAV export
// ---------------------------------------------------------------------------

// Extra silence appended after the last note while rendering so long instrument
// releases (piano/bell/organ) and the delay-feedback tail aren't clipped. The
// unused portion of this tail is trimmed back off after rendering.
const RENDER_TAIL_SECONDS = 4.5
const EXPORT_SAMPLE_RATE = 44100
// Samples quieter than this (across all channels) count as silence when trimming
// the tail. ~-66 dBFS: inaudible, but safely above the noise floor.
const SILENCE_THRESHOLD = 0.0005
// Short fade-out/pad kept after the last audible sample so the file doesn't end
// on an abrupt cut.
const TRIM_PAD_SECONDS = 0.1

// Renders a melody (optionally with bass and/or chords) to an AudioBuffer using
// an OfflineAudioContext, reusing the exact same synthesis as realtime playback.
// Options:
//   instrument: INSTRUMENTS.* for the melody voice (defaults to current)
//   bass:       bass object ({ notes: [...] }) to render with the SYNTH voice
//   withChords: whether to render chord accompaniment
async function renderMelodyToBuffer(melody, { instrument = null, bass = null, withChords = false } = {}) {
  if (!melody || !melody.notes || melody.notes.length === 0) {
    throw new Error('Cannot export an empty melody')
  }

  const useInstrument = instrument || currentInstrument
  const lastNote = melody.notes[melody.notes.length - 1]
  const totalDuration = lastNote.time + lastNote.duration + RENDER_TAIL_SECONDS
  const length = Math.ceil(totalDuration * EXPORT_SAMPLE_RATE)

  const ctx = new OfflineAudioContext(2, length, EXPORT_SAMPLE_RATE)
  const master = buildOutputChain(ctx)

  // Melody voice. Sampled instruments need their own instance bound to this
  // offline context (loaded before rendering, since OfflineAudioContext can't
  // fetch during startRendering); synth voices build oscillators inline.
  if (isSampledInstrument(useInstrument)) {
    const instance = await createOfflineSampledInstrument(useInstrument, ctx, master)
    melody.notes.forEach((note) => {
      // Offline context's currentTime is 0, so note.time is the absolute time.
      startSampledNote(instance, note.midi, note.duration, note.time)
    })
  } else {
    melody.notes.forEach((note) => {
      scheduleNote(ctx, master, midiToFrequency(note.midi), note.duration, note.time, useInstrument)
    })
  }

  // Bass voice. Mirrors realtime: sampled bass under a sampled melody (its own
  // offline instance), synth bass otherwise (oscillators inline).
  if (bass && bass.notes && bass.notes.length > 0) {
    const bassInstrument = bassInstrumentFor(useInstrument)
    if (isSampledInstrument(bassInstrument)) {
      const bassInstance = await createOfflineSampledInstrument(bassInstrument, ctx, master)
      bass.notes.forEach((note) => {
        startSampledNote(bassInstance, note.midi, note.duration, note.time)
      })
    } else {
      bass.notes.forEach((note) => {
        scheduleNote(ctx, master, midiToFrequency(note.midi), note.duration, note.time, bassInstrument)
      })
    }
  }

  // Chord accompaniment
  if (withChords) {
    computeChordTimings(melody.notes).forEach(({ chord, startTime, duration }) => {
      scheduleChord(ctx, master, chordToNotes(chord), duration, startTime)
    })
  }

  return ctx.startRendering()
}

// Returns the number of frames to keep so trailing silence is removed: the last
// audible frame (any channel above SILENCE_THRESHOLD) plus a short pad. Falls
// back to the full length if the buffer is entirely silent.
function framesWithoutTrailingSilence(buffer) {
  const numChannels = buffer.numberOfChannels
  let lastSound = -1

  for (let ch = 0; ch < numChannels; ch++) {
    const data = buffer.getChannelData(ch)
    // Only need to search past the loudest-ending channel found so far.
    for (let i = buffer.length - 1; i > lastSound; i--) {
      if (Math.abs(data[i]) > SILENCE_THRESHOLD) {
        lastSound = i
        break
      }
    }
  }

  if (lastSound < 0) return buffer.length // entirely silent

  const pad = Math.round(TRIM_PAD_SECONDS * buffer.sampleRate)
  return Math.min(buffer.length, lastSound + 1 + pad)
}

// Encodes an AudioBuffer into a 16-bit PCM WAV file as a Blob. Only the first
// `numFrames` frames are written (defaults to the whole buffer).
function audioBufferToWav(buffer, numFrames = buffer.length) {
  const numChannels = buffer.numberOfChannels
  const sampleRate = buffer.sampleRate
  const bytesPerSample = 2 // 16-bit
  const blockAlign = numChannels * bytesPerSample
  const dataSize = numFrames * blockAlign
  const bufferSize = 44 + dataSize

  const arrayBuffer = new ArrayBuffer(bufferSize)
  const view = new DataView(arrayBuffer)

  const writeString = (offset, str) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i))
    }
  }

  // RIFF header
  writeString(0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeString(8, 'WAVE')

  // fmt chunk
  writeString(12, 'fmt ')
  view.setUint32(16, 16, true) // chunk size
  view.setUint16(20, 1, true) // audio format = PCM
  view.setUint16(22, numChannels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * blockAlign, true) // byte rate
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, bytesPerSample * 8, true) // bits per sample

  // data chunk
  writeString(36, 'data')
  view.setUint32(40, dataSize, true)

  // Interleave channels and convert float [-1, 1] to 16-bit PCM
  const channels = []
  for (let ch = 0; ch < numChannels; ch++) {
    channels.push(buffer.getChannelData(ch))
  }

  let offset = 44
  for (let frame = 0; frame < numFrames; frame++) {
    for (let ch = 0; ch < numChannels; ch++) {
      let sample = channels[ch][frame]
      // Clamp to avoid wraparound distortion on peaks
      sample = Math.max(-1, Math.min(1, sample))
      // Scale to signed 16-bit range
      sample = sample < 0 ? sample * 0x8000 : sample * 0x7fff
      view.setInt16(offset, sample, true)
      offset += bytesPerSample
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' })
}

// Renders a melody to a WAV Blob suitable for download or playback, with any
// trailing silence trimmed off.
export async function exportMelodyToWav(melody, options = {}) {
  const buffer = await renderMelodyToBuffer(melody, options)
  const numFrames = framesWithoutTrailingSilence(buffer)
  return audioBufferToWav(buffer, numFrames)
}
