import { useState } from 'react'
import './App.css'
import ChordProgressionInput from './components/ChordProgressionInput'
import MelodyGenerator from './components/MelodyGenerator'
import MelodyDisplay from './components/MelodyDisplay'
import AlgorithmAnalyzer from './components/AlgorithmAnalyzer'

function App() {
  const [chordProgression, setChordProgression] = useState(['C', 'Am', 'F', 'G'])
  const [generatedMelodies, setGeneratedMelodies] = useState([])
  const [selectedMelody, setSelectedMelody] = useState(null)

  const handleMelodyGenerated = (melody, bass = null) => {
    const melodyWithBass = { ...melody, bass }
    setGeneratedMelodies(prev => [...prev, melodyWithBass])
    setSelectedMelody(melodyWithBass)
  }

  const handleRating = (melodyId, rating) => {
    setGeneratedMelodies(prev =>
      prev.map(m => m.id === melodyId ? { ...m, rating } : m)
    )
  }

  return (
    <div className="app">
      <header>
        <h1>🎵 Versificator</h1>
        <p>Create and compare algorithmic melodies</p>
      </header>

      <main>
        <section className="chord-section">
          <ChordProgressionInput
            chordProgression={chordProgression}
            onChordProgressionChange={setChordProgression}
          />
        </section>

        <section className="generator-section">
          <MelodyGenerator
            chordProgression={chordProgression}
            onMelodyGenerated={handleMelodyGenerated}
          />
        </section>

        {selectedMelody && (
          <section className="display-section">
            <MelodyDisplay
              melody={selectedMelody}
              chordProgression={chordProgression}
              onRate={handleRating}
            />
          </section>
        )}

        {generatedMelodies.length > 0 && (
          <section className="analysis-section">
            <AlgorithmAnalyzer
              melodies={generatedMelodies}
              chordProgression={chordProgression}
            />
          </section>
        )}
      </main>
    </div>
  )
}

export default App
