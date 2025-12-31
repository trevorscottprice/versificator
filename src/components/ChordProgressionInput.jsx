import { useState } from 'react'
import { getChordNotes, noteToMidi, detectKey, getRomanNumeral, romanNumeralToChord } from '../utils/musicTheory'
import { playChord, getInstrument } from '../utils/audioEngine'
import { generateRandomChordProgression } from '../utils/chordProgressionGenerator'

const COMMON_CHORDS = [
  'C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim',
  'G', 'Am', 'Bm', 'C', 'D', 'Em', 'F#dim',
  'D', 'Em', 'F#m', 'G', 'A', 'Bm', 'C#dim',
  'A', 'Bm', 'C#m', 'D', 'E', 'F#m', 'G#dim',
  'E', 'F#m', 'G#m', 'A', 'B', 'C#m', 'D#dim'
]

function ChordProgressionInput({ chordProgression, onChordProgressionChange }) {
  const [inputValue, setInputValue] = useState('')
  const [pasteValue, setPasteValue] = useState('')

  const handlePlayChord = (chordName) => {
    const chordNoteNames = getChordNotes(chordName)
    const chordNotes = chordNoteNames.map(note => ({
      note,
      midi: noteToMidi(note, 4)
    }))
    playChord(chordNotes, 1.0, 0, getInstrument())
  }

  const handleAddChord = (chord) => {
    onChordProgressionChange([...chordProgression, chord])
    handlePlayChord(chord)
    setInputValue('')
  }

  const handleRemoveChord = (index) => {
    onChordProgressionChange(chordProgression.filter((_, i) => i !== index))
  }

  const handleCustomChord = (e) => {
    e.preventDefault()
    if (inputValue.trim()) {
      handleAddChord(inputValue.trim())
    }
  }

  const handleRandomProgression = () => {
    const { progression } = generateRandomChordProgression()
    onChordProgressionChange(progression)
  }

  const handlePasteProgression = (e) => {
    e.preventDefault()
    if (pasteValue.trim()) {
      // Split by spaces and filter out empty strings
      const input = pasteValue.trim().split(/\s+/).filter(c => c.length > 0)

      // Try to convert each input - if it's a roman numeral, convert it, otherwise use as-is
      const chords = input.map(chord => {
        // Check if it looks like a roman numeral (contains only roman numeral characters)
        const isRomanNumeral = /^[ivIV]+[°+]?(7|dim|aug)?$/.test(chord)
        if (isRomanNumeral) {
          const converted = romanNumeralToChord(chord, 'C', 'major')
          return converted || chord // Fall back to original if conversion fails
        }
        return chord
      })

      if (chords.length > 0) {
        onChordProgressionChange(chords)
        setPasteValue('')
      }
    }
  }

  // Detect key for roman numeral analysis
  const key = detectKey(chordProgression)

  return (
    <div className="chord-progression-input">
      <h2>Chord Progression</h2>

      <div className="chord-display">
        {chordProgression.map((chord, index) => {
          const romanNumeral = getRomanNumeral(chord, key.root, key.type)
          return (
            <div key={index} className="chord-chip">
              <button
                onClick={() => handlePlayChord(chord)}
                className="play-chord-btn"
                aria-label="Play chord"
                title="Click to hear chord"
              >
                ▶
              </button>
              <div className="chord-label">
                <span className="chord-name">{chord}</span>
                <span className="chord-roman">{romanNumeral}</span>
              </div>
              <button
                onClick={() => handleRemoveChord(index)}
                className="remove-btn"
                aria-label="Remove chord"
              >
                ×
              </button>
            </div>
          )
        })}
        {chordProgression.length === 0 && (
          <p className="empty-state">Add chords to begin</p>
        )}
      </div>

      <div className="chord-input-section">
        <form onSubmit={handlePasteProgression} className="paste-progression-form">
          <textarea
            value={pasteValue}
            onChange={(e) => setPasteValue(e.target.value)}
            placeholder="Paste chord progression: letter names (C Am F G) or Roman numerals (vi ii V I)"
            className="paste-progression-input"
            rows="2"
          />
          <button type="submit" className="add-btn">Set Progression</button>
        </form>

        <div className="common-chords">
          {COMMON_CHORDS.slice(0, 14).map((chord) => (
            <button
              key={chord}
              onClick={() => handleAddChord(chord)}
              className="chord-btn"
            >
              {chord}
            </button>
          ))}
        </div>

        <form onSubmit={handleCustomChord} className="custom-chord-form">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Custom chord (e.g., Cmaj7)"
            className="custom-chord-input"
          />
          <button type="submit" className="add-btn">Add</button>
        </form>

        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button
            onClick={handleRandomProgression}
            className="add-btn"
            style={{ flex: 1 }}
          >
            Random Progression
          </button>
          <button
            onClick={() => onChordProgressionChange([])}
            className="clear-btn"
            disabled={chordProgression.length === 0}
            style={{ flex: 1, marginTop: 0 }}
          >
            Clear All
          </button>
        </div>
      </div>
    </div>
  )
}

export default ChordProgressionInput
