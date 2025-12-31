import { useMemo } from 'react'
import { getInterval, isConsonant } from '../utils/musicTheory'
import { calculatePatternScore, analyzeRhythmicVariety } from '../utils/patternAnalysis'
import { formatAlgorithmName } from '../utils/melodyGenerator'

function AlgorithmAnalyzer({ melodies, chordProgression }) {
  const analysis = useMemo(() => {
    const ratedMelodies = melodies.filter(m => m.rating > 0)

    if (ratedMelodies.length === 0) {
      return null
    }

    const algorithmStats = {}

    ratedMelodies.forEach(melody => {
      if (!algorithmStats[melody.algorithm]) {
        algorithmStats[melody.algorithm] = {
          count: 0,
          totalRating: 0,
          ratings: []
        }
      }

      algorithmStats[melody.algorithm].count++
      algorithmStats[melody.algorithm].totalRating += melody.rating
      algorithmStats[melody.algorithm].ratings.push(melody.rating)
    })

    const algorithmRankings = Object.entries(algorithmStats).map(([algorithm, stats]) => {
      const avgRating = stats.totalRating / stats.count
      return {
        algorithm,
        avgRating,
        count: stats.count,
        ratings: stats.ratings
      }
    }).sort((a, b) => b.avgRating - a.avgRating)

    const highRatedMelodies = ratedMelodies
      .filter(m => m.rating >= 4)
      .sort((a, b) => b.rating - a.rating)

    const patterns = analyzePatterns(highRatedMelodies)

    return {
      algorithmRankings,
      highRatedMelodies,
      patterns,
      totalRated: ratedMelodies.length
    }
  }, [melodies])

  function analyzePatterns(melodies) {
    if (melodies.length === 0) return {}

    let totalIntervalSum = 0
    let totalConsonanceSum = 0
    let totalRangeSum = 0
    let totalPatternScore = 0
    let totalRhythmicVariety = 0
    let count = 0

    melodies.forEach(melody => {
      if (!melody.notes || melody.notes.length < 2) return

      let melodicIntervals = 0
      let consonantIntervals = 0

      for (let i = 1; i < melody.notes.length; i++) {
        const interval = Math.abs(melody.notes[i].midi - melody.notes[i - 1].midi)
        melodicIntervals += interval

        if (isConsonant(melody.notes[i].note, melody.notes[i - 1].note)) {
          consonantIntervals++
        }
      }

      const avgInterval = melodicIntervals / (melody.notes.length - 1)
      const consonanceRatio = consonantIntervals / (melody.notes.length - 1)

      const midiValues = melody.notes.map(n => n.midi)
      const range = Math.max(...midiValues) - Math.min(...midiValues)

      // Calculate pattern score
      const patternAnalysis = calculatePatternScore(melody.notes)
      const rhythmAnalysis = analyzeRhythmicVariety(melody.notes)

      totalIntervalSum += avgInterval
      totalConsonanceSum += consonanceRatio
      totalRangeSum += range
      totalPatternScore += patternAnalysis.score
      totalRhythmicVariety += rhythmAnalysis.varietyScore
      count++
    })

    return {
      avgInterval: (totalIntervalSum / count).toFixed(2),
      avgConsonance: ((totalConsonanceSum / count) * 100).toFixed(1),
      avgRange: (totalRangeSum / count).toFixed(1),
      avgPatternScore: (totalPatternScore / count).toFixed(2),
      avgRhythmicVariety: ((totalRhythmicVariety / count) * 100).toFixed(1)
    }
  }

  if (!analysis) {
    return (
      <div className="algorithm-analyzer">
        <h2>Algorithm Analysis</h2>
        <p className="empty-state">Generate and rate some melodies to see analysis</p>
      </div>
    )
  }

  return (
    <div className="algorithm-analyzer">
      <h2>Algorithm Analysis</h2>
      <p className="subtitle">Based on {analysis.totalRated} rated melodies</p>

      <div className="analysis-section">
        <h3>Algorithm Rankings</h3>
        <div className="rankings">
          {analysis.algorithmRankings.map((rank, index) => (
            <div key={rank.algorithm} className="ranking-item">
              <div className="rank-number">#{index + 1}</div>
              <div className="rank-details">
                <div className="rank-algorithm">
                  {formatAlgorithmName(rank.algorithm)}
                </div>
                <div className="rank-stats">
                  <span className="avg-rating">
                    {rank.avgRating.toFixed(2)} ★
                  </span>
                  <span className="sample-size">
                    ({rank.count} {rank.count === 1 ? 'sample' : 'samples'})
                  </span>
                </div>
              </div>
              <div className="rating-bar">
                <div
                  className="rating-fill"
                  style={{ width: `${(rank.avgRating / 5) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {analysis.highRatedMelodies.length > 0 && (
        <div className="analysis-section">
          <h3>Patterns in High-Rated Melodies (★★★★+)</h3>
          <div className="patterns-grid">
            <div className="pattern-card">
              <div className="pattern-label">Avg Melodic Interval</div>
              <div className="pattern-value">{analysis.patterns.avgInterval} semitones</div>
              <div className="pattern-description">
                {parseFloat(analysis.patterns.avgInterval) < 3
                  ? 'Smooth, stepwise motion'
                  : parseFloat(analysis.patterns.avgInterval) > 5
                  ? 'Large, dramatic leaps'
                  : 'Moderate intervallic movement'}
              </div>
            </div>

            <div className="pattern-card">
              <div className="pattern-label">Consonance Rate</div>
              <div className="pattern-value">{analysis.patterns.avgConsonance}%</div>
              <div className="pattern-description">
                {parseFloat(analysis.patterns.avgConsonance) > 70
                  ? 'High consonance - very harmonious'
                  : parseFloat(analysis.patterns.avgConsonance) > 50
                  ? 'Balanced consonance/dissonance'
                  : 'More dissonant - adventurous'}
              </div>
            </div>

            <div className="pattern-card">
              <div className="pattern-label">Melodic Range</div>
              <div className="pattern-value">{analysis.patterns.avgRange} semitones</div>
              <div className="pattern-description">
                {parseFloat(analysis.patterns.avgRange) < 7
                  ? 'Narrow range - focused'
                  : parseFloat(analysis.patterns.avgRange) > 12
                  ? 'Wide range - expansive'
                  : 'Moderate range'}
              </div>
            </div>

            <div className="pattern-card highlight">
              <div className="pattern-label">Pattern Repetition</div>
              <div className="pattern-value">{analysis.patterns.avgPatternScore}</div>
              <div className="pattern-description">
                {parseFloat(analysis.patterns.avgPatternScore) > 3
                  ? 'Strong use of motifs & patterns'
                  : parseFloat(analysis.patterns.avgPatternScore) > 1.5
                  ? 'Moderate pattern repetition'
                  : 'Low pattern repetition'}
              </div>
            </div>

            <div className="pattern-card highlight">
              <div className="pattern-label">Rhythmic Variety</div>
              <div className="pattern-value">{analysis.patterns.avgRhythmicVariety}%</div>
              <div className="pattern-description">
                {parseFloat(analysis.patterns.avgRhythmicVariety) > 40
                  ? 'High rhythmic diversity'
                  : parseFloat(analysis.patterns.avgRhythmicVariety) > 25
                  ? 'Balanced rhythm patterns'
                  : 'Repetitive rhythms'}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="insights-section">
        <h3>Insights</h3>
        <ul className="insights-list">
          {analysis.algorithmRankings.length > 0 && (
            <li>
              <strong>{formatAlgorithmName(analysis.algorithmRankings[0].algorithm)}</strong>
              {' '}generates the highest-rated melodies on average
            </li>
          )}
          {analysis.patterns.avgConsonance && parseFloat(analysis.patterns.avgConsonance) > 70 && (
            <li>High-rated melodies tend to use consonant intervals</li>
          )}
          {analysis.patterns.avgInterval && parseFloat(analysis.patterns.avgInterval) < 3 && (
            <li>Smoother melodic motion correlates with higher ratings</li>
          )}
          {analysis.patterns.avgPatternScore && parseFloat(analysis.patterns.avgPatternScore) > 2 && (
            <li>High-rated melodies use repeated motifs and patterns</li>
          )}
          {analysis.patterns.avgRhythmicVariety && parseFloat(analysis.patterns.avgRhythmicVariety) > 35 && (
            <li>Rhythmic variety is a key factor in engaging melodies</li>
          )}
          {analysis.highRatedMelodies.length > 0 && (
            <li>{analysis.highRatedMelodies.length} melodies rated 4+ stars</li>
          )}
        </ul>
      </div>
    </div>
  )
}

export default AlgorithmAnalyzer
