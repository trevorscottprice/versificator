# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Versificator is a web application that generates melodies over chord progressions and analyzes which generation algorithms produce the best results. Built with React 19 + Vite, using pure Web Audio API for synthesis.

## Development Commands

```bash
# Install dependencies
npm install

# Start development server (http://localhost:5173)
npm run dev

# Lint code
npm run lint

# Build for production
npm run build

# Preview production build
npm run preview
```

## Architecture

### Component Structure

The app follows a single-page architecture with state managed in [App.jsx](src/App.jsx):

- **State Flow**: App.jsx manages three key pieces of state:
  - `chordProgression`: Array of chord strings (e.g., ['C', 'Am', 'F', 'G'])
  - `generatedMelodies`: Array of all generated melodies with metadata
  - `selectedMelody`: Currently displayed melody

- **Components**:
  - `ChordProgressionInput`: Manages chord progression editing
  - `MelodyGenerator`: Algorithm selection and melody generation controls
  - `MelodyDisplay`: Displays melody as piano roll + playback controls
  - `AlgorithmAnalyzer`: Shows statistical analysis of generated melodies

### Core Utilities (src/utils/)

#### musicTheory.js
Foundation for all musical operations:
- `parseChord()`: Converts chord strings to {root, quality} objects
- `getChordNotes()`: Returns note names for a chord
- `getScale()`: Generates major/minor scales
- `noteToMidi()` / `midiToNote()`: MIDI number conversions
- `getNotesInRange()`: Expands notes across octave ranges
- `isConsonant()`: Determines if two notes are consonant

#### melodyGenerator.js
Implements six generation algorithms, each as a separate function:
- **CHORD_TONES**: Uses only chord notes, includes motif repetition
- **SCALE_BASED**: Uses major/minor scales based on chord quality
- **NEIGHBOR_MOTION**: Stepwise motion with configurable max interval
- **ARPEGGIATED**: Sequential chord notes with pattern variations
- **MELODIC_CONTOUR**: Follows global shapes (wave, arch, ascending, descending)

All generators:
- Take `(chordProgression, config)` parameters
- Return `{notes, algorithm, parameters}` objects
- Each note has `{note, octave, midi, duration, time, chord, chordIndex}`
- Use 2 beats per chord in 4/4 time
- Apply rhythmic patterns from rhythmPatterns.js

Main entry point: `generateMelody()` which:
1. Calls appropriate algorithm
2. Applies tempo variation for natural feel
3. Adds metadata (id, timestamp, bpm)

#### audioEngine.js
Web Audio API wrapper with singleton AudioContext:
- `initAudioContext()`: Creates context + master gain node
- `playNote(frequency, duration, startTime)`: Plays single sine wave with ADSR envelope
- `playMelody(melody, onNotePlay, onComplete, loop, loopState)`: Schedules all notes
- `playMelodyWithChords()`: Plays melody + chord accompaniment
- `stopAllOscillators()`: Stops playback (handles both arrays and loop state objects)
- `midiToFrequency()`: Converts MIDI to Hz using A440 tuning

Key implementation detail: Uses `setTimeout` for UI callbacks and Web Audio's internal scheduling for precise audio timing.

#### rhythmPatterns.js
Generates rhythmic patterns for melodies:
- Five rhythm styles: VARIED, STEADY, SYNCOPATED, LONG_SHORT, DOTTED
- `generateRhythmicPattern(totalBeats, style)`: Creates note durations summing to totalBeats
- `generateRhythmWithRepetition()`: Creates patterns with repeated motifs
- All durations in beats: EIGHTH (0.5), QUARTER (1.0), DOTTED_QUARTER (1.5), HALF (2.0)

#### patternAnalysis.js
Detects repetition in melodies:
- `detectPitchPatterns()`: Finds repeated pitch sequences
- `detectRhythmPatterns()`: Finds repeated rhythm sequences
- `detectCombinedPatterns()`: Finds pitch+rhythm motifs (most musical)
- `detectIntervallicPatterns()`: Finds repeated melodic shapes
- `calculatePatternScore()`: Aggregates all pattern types into normalized score
- `analyzeRhythmicVariety()`: Measures rhythmic diversity

Used by AlgorithmAnalyzer to correlate patterns with user ratings.

## Music Theory Implementation

### Chord Parsing
- Supports: major, minor (m/min), dim, aug, maj7, 7, m7, sus4, sus2
- Flats converted to sharps internally
- Falls back to major if quality unrecognized

### Note Representation
Notes stored as objects with three representations:
```javascript
{ note: 'C', octave: 4, midi: 60 }
```

### Timing System
- All times in beats (not seconds)
- Each chord gets exactly 2 beats
- Tempo variation applied at the end via `applyTempoVariation()`
- Web Audio scheduler works with absolute times from AudioContext.currentTime

## Key Design Patterns

### Algorithm Configuration
Each algorithm accepts a config object with algorithm-specific parameters. Common parameters:
- `octaveRange`: [startOctave, endOctave]
- `rhythmStyle`: from RHYTHM_STYLES enum
- Algorithm-specific: `maxInterval`, `direction`, `contour`, etc.

### Melody Object Structure
Generated melodies are objects with:
```javascript
{
  id: unique_identifier,
  timestamp: ISO_string,
  notes: [...],  // Array of note objects
  algorithm: GENERATION_ALGORITHMS.CHORD_TONES,
  parameters: {...},  // Config used
  bpm: 80-140,  // Randomized
  tempoVariation: 0.05-0.15,  // For natural feel
  rating: undefined  // Set by user later
}
```

### State Management
No external state libraries. All state in App.jsx:
- Melody generation is pure/functional
- Audio engine uses singleton pattern for AudioContext
- Components receive callbacks for state updates

## Adding New Generation Algorithms

1. Add algorithm constant to `GENERATION_ALGORITHMS` in melodyGenerator.js
2. Create generator function: `generateMelody[Name](chordProgression, config)`
3. Use existing helpers: `getChordNotes()`, `getNotesInRange()`, `generateRhythmicPattern()`
4. Return `{notes, algorithm, parameters}` object
5. Add to generators map in `generateMelody()`
6. Update MelodyGenerator.jsx with UI controls and description

Each generator must:
- Respect `octaveRange` from config
- Generate exactly 2 beats per chord
- Use rhythm generation utilities
- Include chord/chordIndex in each note for audio engine

## Testing Generated Melodies

Manual testing workflow:
1. Run dev server
2. Set up chord progression
3. Select algorithm and configure parameters
4. Generate melody and listen
5. Check piano roll visualization
6. Rate melody (ratings feed into analysis)
7. Generate multiple melodies to compare algorithms

No automated tests currently in the project.
