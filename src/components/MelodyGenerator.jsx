import { useState } from 'react'
import { generateMelody, GENERATION_ALGORITHMS, formatAlgorithmName } from '../utils/melodyGenerator'
import { generateBass, BASS_STYLES, formatBassStyleName } from '../utils/bassGenerator'

function MelodyGenerator({ chordProgression, onMelodyGenerated }) {
  const [selectedAlgorithm, setSelectedAlgorithm] = useState(GENERATION_ALGORITHMS.CHORD_TONES)
  const [config, setConfig] = useState({
    octaveRange: [4, 5],
    maxInterval: 4,
    direction: 'up',
    contour: 'wave'
  })
  const [includeBass, setIncludeBass] = useState(false)
  const [bassStyle, setBassStyle] = useState(BASS_STYLES.ROOT_NOTES)
  const [bassRhythm, setBassRhythm] = useState('whole')

  const handleGenerate = () => {
    if (chordProgression.length === 0) {
      alert('Please add chords to the progression first')
      return
    }

    const melody = generateMelody(chordProgression, selectedAlgorithm, config)

    let bass = null
    if (includeBass) {
      // Extract chord boundary times from melody for bass alignment
      const chordTimes = []
      let lastChordIndex = null
      melody.notes.forEach(note => {
        if (note.chordIndex !== lastChordIndex) {
          chordTimes.push(note.time)
          lastChordIndex = note.chordIndex
        }
      })

      // Generate bass using melody's chord timing
      bass = generateBass(
        chordProgression,
        bassStyle,
        {
          octaveRange: [2, 3],
          rhythmStyle: bassRhythm,
          chordTimes: chordTimes  // Pass melody's chord times
        }
      )
    }

    onMelodyGenerated(melody, bass)
  }

  const algorithmDescriptions = {
    [GENERATION_ALGORITHMS.CHORD_TONES]: 'Uses only notes from the chord (most consonant)',
    [GENERATION_ALGORITHMS.SCALE_BASED]: 'Uses notes from the chord\'s scale (major/minor)',
    [GENERATION_ALGORITHMS.NEIGHBOR_MOTION]: 'Creates smooth melodic lines with small intervals',
    [GENERATION_ALGORITHMS.ARPEGGIATED]: 'Plays chord notes in sequence',
    [GENERATION_ALGORITHMS.MELODIC_CONTOUR]: 'Follows a specific melodic shape'
  }

  return (
    <div className="melody-generator">
      <h2>Generate Melody</h2>

      <div className="algorithm-selector">
        <label>Algorithm:</label>
        <select
          value={selectedAlgorithm}
          onChange={(e) => setSelectedAlgorithm(e.target.value)}
          className="algorithm-select"
        >
          {Object.entries(algorithmDescriptions).map(([key, desc]) => (
            <option key={key} value={key}>
              {formatAlgorithmName(key)}
            </option>
          ))}
        </select>
        <p className="algorithm-description">{algorithmDescriptions[selectedAlgorithm]}</p>
      </div>

      <div className="config-panel">
        <div className="config-row">
          <label>
            Octave range:
            <select
              value={config.octaveRange[0]}
              onChange={(e) => setConfig({ ...config, octaveRange: [parseInt(e.target.value), config.octaveRange[1]] })}
            >
              {[3, 4, 5].map(oct => <option key={oct} value={oct}>{oct}</option>)}
            </select>
            to
            <select
              value={config.octaveRange[1]}
              onChange={(e) => setConfig({ ...config, octaveRange: [config.octaveRange[0], parseInt(e.target.value)] })}
            >
              {[4, 5, 6].map(oct => <option key={oct} value={oct}>{oct}</option>)}
            </select>
          </label>
        </div>

        {selectedAlgorithm === GENERATION_ALGORITHMS.NEIGHBOR_MOTION && (
          <div className="config-row">
            <label>
              Max interval (semitones):
              <input
                type="range"
                value={config.maxInterval}
                onChange={(e) => setConfig({ ...config, maxInterval: parseInt(e.target.value) })}
                min="1"
                max="12"
              />
              <span>{config.maxInterval}</span>
            </label>
          </div>
        )}

        {selectedAlgorithm === GENERATION_ALGORITHMS.ARPEGGIATED && (
          <div className="config-row">
            <label>
              Direction:
              <select
                value={config.direction}
                onChange={(e) => setConfig({ ...config, direction: e.target.value })}
              >
                <option value="up">Up</option>
                <option value="down">Down</option>
              </select>
            </label>
          </div>
        )}

        {selectedAlgorithm === GENERATION_ALGORITHMS.MELODIC_CONTOUR && (
          <div className="config-row">
            <label>
              Contour:
              <select
                value={config.contour}
                onChange={(e) => setConfig({ ...config, contour: e.target.value })}
              >
                <option value="wave">Wave</option>
                <option value="ascending">Ascending</option>
                <option value="descending">Descending</option>
                <option value="arch">Arch</option>
              </select>
            </label>
          </div>
        )}
      </div>

      <div className="bass-section">
        <label className="bass-toggle">
          <input
            type="checkbox"
            checked={includeBass}
            onChange={(e) => setIncludeBass(e.target.checked)}
          />
          <span>Generate bass line</span>
        </label>

        {includeBass && (
          <div className="bass-controls">
            <label>
              Bass style:
              <select
                value={bassStyle}
                onChange={(e) => setBassStyle(e.target.value)}
              >
                <option value={BASS_STYLES.ROOT_NOTES}>{formatBassStyleName(BASS_STYLES.ROOT_NOTES)}</option>
                <option value={BASS_STYLES.WALKING_BASS}>{formatBassStyleName(BASS_STYLES.WALKING_BASS)}</option>
                <option value={BASS_STYLES.CHORD_TONES}>{formatBassStyleName(BASS_STYLES.CHORD_TONES)}</option>
                <option value={BASS_STYLES.OCTAVE_JUMP}>{formatBassStyleName(BASS_STYLES.OCTAVE_JUMP)}</option>
              </select>
            </label>

            <label>
              Bass rhythm:
              <select
                value={bassRhythm}
                onChange={(e) => setBassRhythm(e.target.value)}
              >
                <option value="whole">Whole notes</option>
                <option value="half">Half notes</option>
                <option value="quarter">Quarter notes</option>
                <option value="gallop">Gallop (dotted)</option>
                <option value="tresillo">Tresillo (3+3+2)</option>
                <option value="habanera">Habanera</option>
                <option value="charleston">Charleston</option>
              </select>
            </label>
          </div>
        )}
      </div>

      <button onClick={handleGenerate} className="generate-btn">
        Generate Melody {includeBass && '+ Bass'}
      </button>
    </div>
  )
}

export default MelodyGenerator
