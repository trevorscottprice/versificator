# Versificator

A web application that generates melodies over chord progressions and analyzes which generation algorithms produce the best results. Built with React 19 + Vite, using pure Web Audio API for synthesis.

> **Note:** This project was mostly a vibe coding experiment to explore algorithmic composition and user preference analysis.

## Live Demo

🎵 **[Try it live on GitHub Pages](https://yourusername.github.io/versificator/)**

*(Replace `yourusername` with your actual GitHub username after deployment)*

## Features

### 🎹 Chord Progression Input
- Visual chord progression builder
- Pre-populated common chords
- Support for custom chord notation (major, minor, 7th, etc.)
- Easy add/remove interface

### 🎵 Multiple Generation Algorithms
1. **Chord Tones**: Uses only notes from each chord with motif repetition (most consonant)
2. **Scale Based**: Draws from the chord's major/minor scale
3. **Neighbor Motion**: Creates smooth lines with small melodic intervals
4. **Arpeggiated**: Plays chord notes in ascending or descending sequence
5. **Melodic Contour**: Follows specific shapes (wave, arch, ascending, descending)
6. **Random Walk**: Probabilistic note selection with controlled randomness

### 🎼 Real-time Audio Playback
- Browser-based Web Audio API synthesis
- Visual piano roll display
- Note-by-note playback highlighting
- Play/pause and loop controls
- Bass line accompaniment generation
- Chord progression accompaniment

### ⭐ Rating & Analysis System
- Rate generated melodies on a 5-star scale
- Algorithm performance rankings based on ratings
- Pattern analysis of highly-rated melodies:
  - Average melodic intervals
  - Consonance ratios
  - Melodic range analysis
  - Rhythmic variety detection
  - Pitch, rhythm, and intervallic pattern recognition
- Automatic insights generation

### 📊 Algorithm Learning
The app tracks which algorithms produce melodies you prefer and analyzes:
- Which generation techniques work best for your chord progressions
- Common characteristics of highly-rated melodies
- Melodic patterns that make melodies sound "good"

## Quick Start (Local Development)

```bash
# Install dependencies
npm install

# Start dev server
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

### Other Commands

```bash
# Lint code
npm run lint

# Build for production
npm run build

# Preview production build
npm run preview
```

## How to Use

1. **Add Chords**: Click on common chords, enter custom chords, or generate a random progression
2. **Select Algorithm**: Choose a melody generation algorithm from the dropdown
3. **Configure Parameters**: Adjust notes per chord, octave range, rhythm style, and algorithm-specific settings
4. **Generate**: Click "Generate Melody" to create a new melody
5. **Listen & Rate**: Play the melody and rate it (1-5 stars)
6. **Export**: Export melodies to ABC notation format
7. **Analyze**: Generate multiple melodies and see which algorithms work best

## Deployment to GitHub Pages

This project automatically deploys to GitHub Pages on every push to the `main` branch.

### Initial Setup

1. **Push to GitHub:**
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/yourusername/versificator.git
   git push -u origin main
   ```

2. **Enable GitHub Pages:**
   - Go to your repository on GitHub
   - Navigate to **Settings** → **Pages**
   - Under **Source**, select **GitHub Actions**

3. **Update the base path:**
   - If your repo name is NOT `versificator`, edit `vite.config.js`
   - Change `base: '/versificator/'` to `base: '/your-repo-name/'`

4. **Wait for deployment:**
   - GitHub Actions will automatically build and deploy
   - Check the **Actions** tab to monitor progress
   - Your app will be live at `https://yourusername.github.io/versificator/`

### Manual Deployment

To manually trigger a deployment:
- Go to **Actions** tab in GitHub
- Select **Deploy to GitHub Pages** workflow
- Click **Run workflow**

## Project Structure

```
versificator/
├── .github/
│   └── workflows/
│       └── deploy.yml          # GitHub Actions deployment workflow
├── src/
│   ├── components/             # React components
│   │   ├── ChordProgressionInput.jsx
│   │   ├── MelodyGenerator.jsx
│   │   ├── MelodyDisplay.jsx
│   │   └── AlgorithmAnalyzer.jsx
│   └── utils/                  # Core utilities
│       ├── musicTheory.js      # Music theory foundations
│       ├── melodyGenerator.js  # 6 generation algorithms
│       ├── audioEngine.js      # Web Audio API wrapper
│       ├── rhythmPatterns.js   # Rhythm generation
│       ├── patternAnalysis.js  # Pattern detection
│       └── bassGenerator.js    # Bass line generation
├── index.html
├── vite.config.js
├── package.json
├── CLAUDE.md                   # AI coding assistant instructions
└── README.md                   # This file
```

## Technical Details

### Music Theory Implementation
- 12-tone equal temperament
- Chord parsing with support for major, minor, diminished, augmented, sus4, sus2, and 7th chords
- Scale generation (major and minor)
- Consonance detection based on intervallic relationships
- MIDI number conversion with A440 tuning

### Audio Engine
- Pure Web Audio API (no external audio libraries)
- Sine wave synthesis with ADSR envelopes
- Timing-accurate note scheduling using AudioContext
- `setTimeout` for UI callbacks, Web Audio's internal scheduling for precise timing

### Melody Generation
Each algorithm uses different musical principles:
- **Chord tones** ensure harmonic stability with motif repetition
- **Scale-based** allows more melodic freedom while staying tonal
- **Neighbor motion** creates singable, smooth melodies
- **Arpeggios** create structured, rhythmic patterns
- **Contours** shape the overall melodic arc
- **Random walk** uses probabilistic selection for unpredictable melodies

All generators:
- Take `(chordProgression, config)` parameters
- Return `{notes, algorithm, parameters}` objects
- Each note has `{note, octave, midi, duration, time, chord, chordIndex}`
- Use 2 beats per chord in 4/4 time
- Apply tempo variation (80-140 BPM) for natural feel

### Rhythm Generation
- Five rhythm styles: Varied, Steady, Syncopated, Long-Short, Dotted
- Support for motif repetition in rhythm patterns
- Note durations: eighth (0.5), quarter (1.0), dotted quarter (1.5), half (2.0) notes

### Analysis Engine
Statistical analysis includes:
- Average rating per algorithm
- Melodic interval analysis (smooth vs. angular)
- Consonance ratio (harmonic vs. dissonant)
- Range analysis (narrow vs. wide)
- Pattern detection (pitch patterns, rhythm patterns, intervallic patterns, combined motifs)
- Rhythmic variety scoring
- Correlation between patterns and user ratings

## Tech Stack

- **React 19** - UI framework
- **Vite** - Build tool and dev server
- **Web Audio API** - Audio synthesis and playback
- **GitHub Actions** - CI/CD and deployment
- **GitHub Pages** - Static site hosting
- **Pure CSS** - No UI frameworks

## Future Enhancements

Potential additions:
- Export melodies as MIDI files (ABC notation currently supported)
- More sophisticated synthesis (different waveforms, effects)
- Harmony generation (countermelodies)
- Machine learning to predict ratings
- Save/load functionality
- Share melodies via URL
- Additional rhythm variation patterns

## Documentation

See [CLAUDE.md](CLAUDE.md) for detailed architecture documentation and development guidance.

## License

MIT
