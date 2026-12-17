// Sample-based instruments backed by the `smplr` library.
//
// This is the "real recordings" path, in contrast to the oscillator-based
// synthesis in audioEngine.js. Each instrument here plays pitched samples of an
// actual acoustic instrument (grand piano, acoustic guitar), which is why they
// sound dramatically more realistic than stacked oscillators.
//
// smplr is loaded via dynamic import so its sample-loading code and the network
// fetch for the sample set only happen when a sampled voice is actually used —
// the synth voices (and users who never touch the sampled ones) pay nothing.

// IDs for the sampled voices. Kept distinct from the synth INSTRUMENTS enum in
// audioEngine.js so both can coexist in the UI for A/B comparison.
export const SAMPLED_INSTRUMENTS = {
  PIANO_SAMPLED: 'piano-sampled',
  GUITAR_SAMPLED: 'guitar-sampled',
  BASS_SAMPLED: 'bass-sampled'
}

// How to construct each sampled voice. `destination` routes the instrument's
// output into our existing master/delay chain instead of straight to the
// speakers, so sampled notes get the same subtle delay as the synth voices.
const SAMPLED_CONFIG = {
  [SAMPLED_INSTRUMENTS.PIANO_SAMPLED]: {
    label: 'Piano (Sampled)',
    create: (smplr, ctx, destination) =>
      new smplr.SplendidGrandPiano(ctx, { destination, volume: 110 })
  },
  [SAMPLED_INSTRUMENTS.GUITAR_SAMPLED]: {
    label: 'Guitar (Sampled)',
    // General MIDI acoustic steel-string guitar from the gleitz soundfont set.
    create: (smplr, ctx, destination) =>
      new smplr.Soundfont(ctx, {
        instrument: 'acoustic_guitar_steel',
        destination,
        volume: 110
      })
  },
  [SAMPLED_INSTRUMENTS.BASS_SAMPLED]: {
    label: 'Bass (Sampled)',
    // General MIDI finger electric bass — a neutral, present bass that sits well
    // under the sampled melody voices. Used automatically for the bass line when
    // a sampled melody instrument is selected (see bassInstrumentFor in audioEngine).
    create: (smplr, ctx, destination) =>
      new smplr.Soundfont(ctx, {
        instrument: 'electric_bass_finger',
        destination,
        volume: 115
      })
  }
}

export function isSampledInstrument(id) {
  return Object.prototype.hasOwnProperty.call(SAMPLED_CONFIG, id)
}

// Default note velocity (0–127) used for every sampled note. The generators
// don't model dynamics, so a single moderate-forte velocity is used throughout.
const DEFAULT_VELOCITY = 100

// Lazy single import of the smplr module shared by every instrument.
let smplrModulePromise = null
function loadSmplr() {
  if (!smplrModulePromise) {
    smplrModulePromise = import('smplr')
  }
  return smplrModulePromise
}

// -------------------------------------------------------------------------
// Realtime instances
// -------------------------------------------------------------------------
// Realtime playback is synchronous (see audioEngine's scheduleNote), but
// loading samples is async. We therefore cache one instance per instrument,
// bound to the realtime AudioContext, and expose:
//   - getRealtimeSampledInstrument(): kicks off loading / returns the ready promise
//   - getLoadedSampledInstance():     synchronous accessor, null until ready
// Callers preload (awaiting the promise) before starting playback, then the
// synchronous scheduler can grab the ready instance.

// id -> { instance: Smplr|null, ready: Promise<Smplr> }
const realtimeCache = new Map()

// Ensures a realtime instance exists and is loading/loaded. Returns a promise
// that resolves once the instrument's samples are ready to play.
export function getRealtimeSampledInstrument(id, ctx, destination) {
  if (!isSampledInstrument(id)) return Promise.resolve(null)

  let entry = realtimeCache.get(id)
  if (!entry) {
    entry = { instance: null, ready: null }
    realtimeCache.set(id, entry)
    entry.ready = loadSmplr().then(async (smplr) => {
      const instance = SAMPLED_CONFIG[id].create(smplr, ctx, destination)
      await instance.ready
      entry.instance = instance
      return instance
    })
  }
  return entry.ready
}

// Synchronous accessor for the scheduler. Returns the instance only if its
// samples have finished loading, otherwise null.
export function getLoadedSampledInstance(id) {
  const entry = realtimeCache.get(id)
  return entry && entry.instance ? entry.instance : null
}

// Stops any currently-sounding sampled notes across all realtime instances.
// Called when the user hits stop so a looping sampled melody is cut cleanly.
export function stopAllSampled() {
  for (const entry of realtimeCache.values()) {
    if (entry.instance) {
      try {
        entry.instance.stop()
      } catch {
        // Instrument already stopped / nothing playing.
      }
    }
  }
}

// -------------------------------------------------------------------------
// Offline instances (WAV export)
// -------------------------------------------------------------------------
// Offline rendering uses a separate OfflineAudioContext, so it needs its own
// instrument instance bound to that context. Unlike realtime, the whole export
// path is already async, so we can simply await readiness here. Samples are
// re-fetched from the browser HTTP cache and decoded against the offline
// context's sample rate.
export async function createOfflineSampledInstrument(id, ctx, destination) {
  if (!isSampledInstrument(id)) return null
  const smplr = await loadSmplr()
  const instance = SAMPLED_CONFIG[id].create(smplr, ctx, destination)
  await instance.ready
  return instance
}

// Schedules a single sampled note on an smplr instance. Shared by realtime and
// offline so scheduling semantics stay identical.
//   time: absolute AudioContext time (ctx.currentTime + offset for realtime,
//         the raw note time for offline where currentTime is 0).
export function startSampledNote(instance, midi, duration, time) {
  instance.start({ note: midi, time, duration, velocity: DEFAULT_VELOCITY })
}
