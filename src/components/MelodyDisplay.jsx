import { useState, useEffect, useRef } from 'react'
import { playMelody, playMelodyWithChords, playMelodyWithBass, playMelodyWithBassAndChords, stopAllOscillators, INSTRUMENTS, setInstrument, exportMelodyToWav, preloadInstrument, isInstrumentReady, preloadPlayback, isPlaybackReady } from '../utils/audioEngine'
import { SAMPLED_INSTRUMENTS } from '../utils/sampledInstruments'
import { exportToABC, copyABCToClipboard } from '../utils/abcExporter'
import { formatAlgorithmName } from '../utils/melodyGenerator'
import { formatBassStyleName } from '../utils/bassGenerator'

function MelodyDisplay({ melody, chordProgression, onRate }) {
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentNoteIndex, setCurrentNoteIndex] = useState(-1)
  const [playWithChords, setPlayWithChords] = useState(true)
  const [rating, setRating] = useState(melody.rating || 0)
  const [playbackSpeed, setPlaybackSpeed] = useState(1.0)
  const [selectedInstrument, setSelectedInstrument] = useState(SAMPLED_INSTRUMENTS.PIANO_SAMPLED)
  const [showBass, setShowBass] = useState(true)
  const [exportStatus, setExportStatus] = useState('')
  const [isExportingWav, setIsExportingWav] = useState(false)
  // The "Paste into abcjs.net" hint only makes sense once sheet music is on the clipboard.
  const [hasCopiedABC, setHasCopiedABC] = useState(false)
  const [isLoadingInstrument, setIsLoadingInstrument] = useState(false)

  // Calculate current BPM based on melody's base BPM and playback speed
  const currentBPM = Math.round(melody.bpm * playbackSpeed)

  // Loop state lives in a ref so the melody-change effect below can stop the
  // loop that is actually running, not a stale copy captured by a closure.
  const oscillatorsRef = useRef(null)
  const isPlayingRef = useRef(false)
  const startPlaybackRef = useRef(null)

  // Must be declared before the melody effect: effects run in order, so this
  // makes the melody effect see this render's startPlayback (new melody/settings).
  useEffect(() => {
    isPlayingRef.current = isPlaying
    startPlaybackRef.current = startPlayback
  })

  useEffect(() => {
    setRating(melody.rating || 0)
    setCurrentNoteIndex(-1)

    // If a loop is running when a new melody arrives (e.g. Generate was clicked),
    // swap it in immediately instead of continuing to loop the old one.
    if (isPlayingRef.current) {
      stopAllOscillators(oscillatorsRef.current)
      oscillatorsRef.current = null
      startPlaybackRef.current?.()
    }
  }, [melody])

  const handleInstrumentChange = (instrument) => {
    setSelectedInstrument(instrument)
    setInstrument(instrument)
    // Start downloading samples right away so Play is responsive. isInstrumentReady
    // is true immediately for synth voices, so this only fires for sampled ones.
    if (!isInstrumentReady(instrument)) {
      setIsLoadingInstrument(true)
      preloadInstrument(instrument).finally(() => setIsLoadingInstrument(false))
    }
  }

  const handlePlay = async () => {
    if (isPlaying) {
      stopAllOscillators(oscillatorsRef.current)
      oscillatorsRef.current = null
      setIsPlaying(false)
      setCurrentNoteIndex(-1)
      return
    }

    await startPlayback()
  }

  // Starts looping playback of the current `melody` with the current settings.
  const startPlayback = async () => {
    setInstrument(selectedInstrument)

    // Sampled voices must finish loading before the (synchronous) scheduler runs,
    // or early notes are dropped. This covers the melody voice and, when the bass
    // line will play, its paired bass voice. Synth voices resolve immediately.
    const useBass = !!(melody.bass && showBass)
    if (!isPlaybackReady(selectedInstrument, useBass)) {
      setIsLoadingInstrument(true)
      try {
        await preloadPlayback(selectedInstrument, useBass)
      } finally {
        setIsLoadingInstrument(false)
      }
    }

    setIsPlaying(true)

    // Create a tempo-adjusted copy of the melody
    const adjustedMelody = {
      ...melody,
      notes: melody.notes.map(note => ({
        ...note,
        time: note.time / playbackSpeed,
        duration: note.duration / playbackSpeed
      }))
    }

    // Create a tempo-adjusted bass if present
    const adjustedBass = melody.bass ? {
      ...melody.bass,
      notes: melody.bass.notes.map(note => ({
        ...note,
        time: note.time / playbackSpeed,
        duration: note.duration / playbackSpeed
      }))
    } : null

    // Play with bass and chords if bass is present
    if (melody.bass && showBass) {
      const loopState = playMelodyWithBassAndChords(
        adjustedMelody,
        adjustedBass,
        (index) => setCurrentNoteIndex(index),
        () => {
          setIsPlaying(false)
          setCurrentNoteIndex(-1)
        },
        true  // Enable looping
      )
      oscillatorsRef.current = loopState
    } else if (playWithChords) {
      const loopState = playMelodyWithChords(
        adjustedMelody,
        null,
        (index) => setCurrentNoteIndex(index),
        () => {
          setIsPlaying(false)
          setCurrentNoteIndex(-1)
        },
        true  // Enable looping
      )
      oscillatorsRef.current = loopState
    } else {
      const loopState = playMelody(
        adjustedMelody,
        (index) => setCurrentNoteIndex(index),
        () => {
          setIsPlaying(false)
          setCurrentNoteIndex(-1)
        },
        true  // Enable looping
      )
      oscillatorsRef.current = loopState
    }
  }

  const handleRating = (value) => {
    setRating(value)
    onRate(melody.id, value)
  }

  const handleExportWav = async () => {
    if (isExportingWav) return
    setIsExportingWav(true)
    setExportStatus('⏳ Rendering WAV…')

    try {
      // Apply the same tempo adjustment used for playback so the export matches
      // what the user hears.
      const adjustedMelody = {
        ...melody,
        notes: melody.notes.map(note => ({
          ...note,
          time: note.time / playbackSpeed,
          duration: note.duration / playbackSpeed
        }))
      }

      const adjustedBass = melody.bass ? {
        ...melody.bass,
        notes: melody.bass.notes.map(note => ({
          ...note,
          time: note.time / playbackSpeed,
          duration: note.duration / playbackSpeed
        }))
      } : null

      // Mirror the playback routing: bass+chords when bass is shown, otherwise
      // chords-only (if toggled), otherwise melody alone.
      const useBass = melody.bass && showBass
      const options = {
        instrument: selectedInstrument,
        bass: useBass ? adjustedBass : null,
        withChords: useBass || playWithChords
      }

      const blob = await exportMelodyToWav(adjustedMelody, options)

      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `versificator-${formatAlgorithmName(melody.algorithm).replace(/\s+/g, '-').toLowerCase()}-${melody.id}.wav`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)

      setExportStatus('✓ WAV downloaded!')
      setTimeout(() => setExportStatus(''), 3000)
    } catch (error) {
      setExportStatus('✗ WAV export failed')
      setTimeout(() => setExportStatus(''), 3000)
    } finally {
      setIsExportingWav(false)
    }
  }

  const handleExportABC = async () => {
    try {
      const abcNotation = exportToABC(melody, chordProgression)
      await copyABCToClipboard(abcNotation)
      setExportStatus('✓ Copied to clipboard!')
      setHasCopiedABC(true)
      setTimeout(() => setExportStatus(''), 3000)
    } catch (error) {
      setExportStatus('✗ Failed to copy')
      setTimeout(() => setExportStatus(''), 3000)
    }
  }

  return (
    <div className="melody-display">
      <div className="melody-header">
        <h2>Generated Melody</h2>
        <div className="melody-info">
          <span className="algorithm-badge">{formatAlgorithmName(melody.algorithm)}</span>
          <span className="note-count">{melody.notes.length} notes</span>
          {melody.bass && (
            <span className="bass-badge">+ Bass ({formatBassStyleName(melody.bass.style)})</span>
          )}
        </div>
      </div>

      <div className="playback-controls">
        <div className="main-controls">
          <button onClick={handlePlay} className="play-btn" disabled={isLoadingInstrument}>
            {isLoadingInstrument ? '⏳ Loading…' : (isPlaying ? '⏸ Pause' : '▶ Play')}
          </button>

          <div className="export-section">
            <button
              onClick={handleExportWav}
              className="export-btn-small"
              disabled={isExportingWav}
            >
              {isExportingWav ? '⏳ Rendering…' : '🎵 Export to WAV'}
            </button>
            <button onClick={handleExportABC} className="export-btn-small">
              📄 Export Sheet Music
            </button>
            {exportStatus && (
              <span className="export-status">{exportStatus}</span>
            )}
            {!exportStatus && hasCopiedABC && (
              <span className="export-hint">
                Paste into <a href="https://www.abcjs.net/abcjs-editor.html" target="_blank" rel="noopener noreferrer">abcjs.net</a>
              </span>
            )}
          </div>
        </div>

        <div className="playback-controls-row">
          {melody.bass ? (
            <label className="chord-toggle">
              <input
                type="checkbox"
                checked={showBass}
                onChange={(e) => setShowBass(e.target.checked)}
              />
              <span>Play with bass</span>
            </label>
          ) : (
            <label className="chord-toggle">
              <input
                type="checkbox"
                checked={playWithChords}
                onChange={(e) => setPlayWithChords(e.target.checked)}
              />
              <span>Play with chords</span>
            </label>
          )}

          <label className="instrument-selector">
            <span>Instrument:</span>
            <select
              value={selectedInstrument}
              onChange={(e) => handleInstrumentChange(e.target.value)}
              disabled={isPlaying}
            >
              <optgroup label="Sampled (real recordings)">
                <option value={SAMPLED_INSTRUMENTS.PIANO_SAMPLED}>Piano (Sampled)</option>
                <option value={SAMPLED_INSTRUMENTS.GUITAR_SAMPLED}>Guitar (Sampled)</option>
              </optgroup>
              <optgroup label="Synthesized">
                <option value={INSTRUMENTS.PIANO}>Piano (Synth)</option>
                <option value={INSTRUMENTS.GUITAR}>Guitar (Synth)</option>
                <option value={INSTRUMENTS.BELL}>Bell</option>
                <option value={INSTRUMENTS.SYNTH}>Synth</option>
                <option value={INSTRUMENTS.ORGAN}>Organ</option>
              </optgroup>
            </select>
          </label>

          <label className="speed-control">
            <span>Tempo: {currentBPM} BPM</span>
            <input
              type="range"
              value={playbackSpeed}
              onChange={(e) => setPlaybackSpeed(parseFloat(e.target.value))}
              min="0.5"
              max="2.0"
              step="0.1"
              disabled={isPlaying}
            />
          </label>
        </div>
      </div>

      <div className="melody-visualization">
        <div className="piano-roll-container">
          <div className="piano-roll" style={{
            width: `${Math.max(800, (melody.notes[melody.notes.length - 1].time + melody.notes[melody.notes.length - 1].duration + 2) * 80)}px`
          }}>
            {/* Render grid lines at chord boundaries */}
            {(() => {
              const chordBoundaries = []
              let currentChordIndex = null

              melody.notes.forEach((note, index) => {
                if (note.chordIndex !== currentChordIndex) {
                  chordBoundaries.push({
                    time: note.time,
                    chord: note.chord,
                    chordIndex: note.chordIndex
                  })
                  currentChordIndex = note.chordIndex
                }
              })

              return chordBoundaries.map((boundary, index) => (
                <div
                  key={`chord-boundary-${index}`}
                  className="chord-boundary-line"
                  style={{
                    position: 'absolute',
                    left: `${boundary.time * 80}px`,
                    top: 0,
                    bottom: 0,
                    width: '2px',
                    backgroundColor: 'rgba(102, 126, 234, 0.3)',
                    pointerEvents: 'none',
                    zIndex: 5
                  }}
                >
                  <span
                    style={{
                      position: 'absolute',
                      top: '5px',
                      left: '5px',
                      fontSize: '11px',
                      color: 'rgba(102, 126, 234, 0.8)',
                      fontWeight: 'bold',
                      backgroundColor: 'rgba(0, 0, 0, 0.5)',
                      padding: '2px 4px',
                      borderRadius: '3px'
                    }}
                  >
                    {boundary.chord}
                  </span>
                </div>
              ))
            })()}

            {/* Render bass notes first (behind melody) */}
            {melody.bass && melody.bass.notes.map((note, index) => {
              const height = 20
              const top = 100 - ((note.midi - 48) * 3)
              const left = note.time * 80
              const width = note.duration * 80
              const noteName = `${note.note}${note.octave}`

              return (
                <div
                  key={`bass-${index}`}
                  className="note-block bass-note"
                  style={{
                    position: 'absolute',
                    top: `${top}px`,
                    left: `${left}px`,
                    width: `${width}px`,
                    height: `${height}px`,
                    backgroundColor: '#FF6B35',
                    border: '1px solid #CC5529',
                    borderRadius: '2px',
                    zIndex: 8,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '10px',
                    fontWeight: 'bold',
                    color: 'white',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    padding: '0 2px',
                    opacity: 0.85
                  }}
                  title={`Bass: ${noteName}`}
                >
                  {width > 30 ? noteName : ''}
                </div>
              )
            })}

            {/* Render melody notes on top */}
            {melody.notes.map((note, index) => {
              const isActive = index === currentNoteIndex
              const height = 20
              const top = 100 - ((note.midi - 48) * 3)
              const left = note.time * 80
              const width = note.duration * 80
              const noteName = `${note.note}${note.octave}`

              return (
                <div
                  key={`melody-${index}`}
                  className={`note-block ${isActive ? 'active' : ''}`}
                  style={{
                    position: 'absolute',
                    top: `${top}px`,
                    left: `${left}px`,
                    width: `${width}px`,
                    height: `${height}px`,
                    backgroundColor: isActive ? '#4CAF50' : '#2196F3',
                    border: '1px solid #1976D2',
                    borderRadius: '2px',
                    transition: 'background-color 0.1s',
                    zIndex: 10,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '10px',
                    fontWeight: 'bold',
                    color: 'white',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    padding: '0 2px'
                  }}
                  title={noteName}
                >
                  {width > 30 ? noteName : ''}
                </div>
              )
            })}
          </div>
        </div>
      </div>

      <div className="rating-section">
        <h3>Rate this melody:</h3>
        <div className="star-rating">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              onClick={() => handleRating(star)}
              className={`star-btn ${star <= rating ? 'active' : ''}`}
            >
              ★
            </button>
          ))}
        </div>
        <p className="rating-label">
          {rating === 0 && 'Not rated'}
          {rating === 1 && 'Poor'}
          {rating === 2 && 'Fair'}
          {rating === 3 && 'Good'}
          {rating === 4 && 'Great'}
          {rating === 5 && 'Excellent'}
        </p>
      </div>
    </div>
  )
}

export default MelodyDisplay
