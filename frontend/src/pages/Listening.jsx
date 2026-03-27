import { useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Spectrum from '../components/Spectrum';
import StatusBadge from '../components/StatusBadge';
import ThemeToggle from '../components/ThemeToggle';
import ThinkingToggle from '../components/ThinkingToggle';
import { useAudioPlayer } from '../hooks/useAudioPlayer';
import {
  getListeningTopics,
  generateListeningExercise,
  evaluateListening,
  synthesizeSpeech,
  synthesizeSlow,
} from '../services/api';

export default function Listening() {
  const navigate = useNavigate();
  const { isPlaying, play } = useAudioPlayer();

  const [topics, setTopics] = useState([]);
  const [exercise, setExercise] = useState(null);
  const [userAnswer, setUserAnswer] = useState('');
  const [result, setResult] = useState(null);
  const [difficulty, setDifficulty] = useState('easy');
  const [status, setStatus] = useState('idle');
  const [statusText, setStatusText] = useState('Choose a topic to start');
  const [loading, setLoading] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [model] = useState(() => localStorage.getItem('ebgliseu-model') || null);
  const [selectedTopicId, setSelectedTopicId] = useState(null);

  useEffect(() => {
    getListeningTopics()
      .then((d) => setTopics(d.topics || []))
      .catch(() => {});
  }, []);

  const startExercise = useCallback(
    async (topic, topicId) => {
      setLoading(true);
      setSelectedTopicId(topicId);
      setResult(null);
      setUserAnswer('');
      setShowTranscript(false);
      setStatus('processing');
      setStatusText('Generating listening exercise...');
      try {
        const data = await generateListeningExercise(topic, difficulty, model, thinking);
        setExercise(data);
        setStatusText('Edge is speaking...');
        const blob = await synthesizeSpeech(data.passage);
        play(blob);
        setStatus('idle');
        setStatusText('Listen carefully, then type what you heard.');
      } catch {
        setStatus('idle');
        setStatusText('Error generating exercise. Try again.');
        setSelectedTopicId(null);
      }
      setLoading(false);
    },
    [difficulty, model, thinking, play],
  );

  const replayPassage = useCallback(async () => {
    if (!exercise) return;
    try {
      const blob = await synthesizeSpeech(exercise.passage);
      play(blob);
    } catch {
      /* ignore */
    }
  }, [exercise, play]);

  const replaySlowPassage = useCallback(async () => {
    if (!exercise) return;
    try {
      const blob = await synthesizeSlow(exercise.passage);
      play(blob);
    } catch {
      /* ignore */
    }
  }, [exercise, play]);

  const submitAnswer = useCallback(async () => {
    if (!exercise || !userAnswer.trim()) return;
    setLoading(true);
    setStatus('processing');
    setStatusText('Evaluating your answer...');
    try {
      const data = await evaluateListening(
        exercise.passage,
        JSON.stringify(exercise.key_points),
        userAnswer,
        model,
        thinking,
      );
      setResult(data);
      setStatus(data.is_correct ? 'success' : 'idle');
      setStatusText(
        data.is_correct ? 'Great comprehension!' : 'Keep practicing your listening.',
      );
    } catch {
      setStatus('idle');
      setStatusText('Error evaluating. Try again.');
    }
    setLoading(false);
  }, [exercise, userAnswer, model, thinking]);

  const resetExercise = useCallback(() => {
    setExercise(null);
    setResult(null);
    setUserAnswer('');
    setShowTranscript(false);
    setSelectedTopicId(null);
    setStatus('idle');
    setStatusText('Choose a topic to start');
  }, []);

  const filteredTopics = topics.filter((t) => !t.difficulty || t.difficulty === difficulty);

  return (
    <>
      {/* Background */}
      <div className="bg-decoration">
        <div
          className="bg-blob bg-blob-secondary"
          style={{ top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: '50rem', height: '50rem' }}
        />
      </div>

      {/* Header */}
      <header className="header-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
          <button className="btn-icon" onClick={() => navigate('/')}>
            <span className="material-symbols-outlined">arrow_back_ios_new</span>
          </button>
          <div>
            <span className="header-logo">Ebgliseu</span>
            <div className="header-mode">
              <span className="header-mode-dot" />
              <span className="header-mode-text">Listening Mode</span>
            </div>
          </div>
        </div>
        <div className="header-actions">
          <ThinkingToggle thinking={thinking} onToggle={() => setThinking((t) => !t)} />
          <ThemeToggle />
        </div>
      </header>

      <main className="app-layout">
        {/* Page header */}
        <div style={{ marginBottom: '1.5rem' }} className="fade-in">
          <h1 className="page-title">Listening</h1>
          <p className="page-subtitle">Listen to Edge and test your comprehension</p>
        </div>

        <div className="page-sidebar-layout">
          {/* ── LEFT: Topic & Difficulty Panel ── */}
          <aside style={{ position: 'sticky', top: '7rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {/* Active exercise badge */}
            {exercise && (
              <div
                className="glass-card fade-in"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  padding: '0.875rem 1.25rem',
                  background: 'color-mix(in srgb, var(--secondary-container) 15%, transparent)',
                  borderColor: 'color-mix(in srgb, var(--secondary) 25%, transparent)',
                }}
              >
                <span className="material-symbols-outlined" style={{ color: 'var(--secondary)', fontSize: '1.125rem' }}>
                  radio_button_checked
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p className="section-label">Active Exercise</p>
                  <p style={{ fontSize: '0.875rem', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {exercise.topic || 'Listening Exercise'}
                  </p>
                </div>
              </div>
            )}

            {/* Difficulty selector */}
            <div className="glass-card">
              <p className="section-label" style={{ marginBottom: '0.625rem' }}>Difficulty</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {[
                  { id: 'easy', icon: 'sentiment_satisfied' },
                  { id: 'medium', icon: 'psychology' },
                  { id: 'hard', icon: 'bolt' },
                ].map(({ id, icon }) => (
                  <button
                    key={id}
                    className={`btn ${difficulty === id ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ justifyContent: 'flex-start', padding: '0.625rem 1rem', fontSize: '0.8125rem', textTransform: 'capitalize' }}
                    onClick={() => setDifficulty(id)}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>{icon}</span>
                    {id}
                  </button>
                ))}
              </div>
            </div>

            {/* Topics */}
            <div className="glass-card" style={{ flex: 1 }}>
              <p className="section-label" style={{ marginBottom: '0.625rem' }}>Topics</p>
              <div className="sidebar-topic-list">
                {filteredTopics.length === 0 ? (
                  <p style={{ fontSize: '0.8125rem', color: 'var(--outline)' }}>No topics for this difficulty.</p>
                ) : (
                  filteredTopics.map((t) => (
                    <button
                      key={t.id}
                      className={`topic-card ${selectedTopicId === t.id ? 'topic-card-active' : ''}`}
                      onClick={() => startExercise(t.title, t.id)}
                      disabled={loading}
                    >
                      <p className="topic-card-title">{t.title}</p>
                    </button>
                  ))
                )}
              </div>
              {exercise && (
                <button className="btn btn-ghost" style={{ width: '100%', marginTop: '1rem' }} onClick={resetExercise}>
                  <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>refresh</span>
                  New Exercise
                </button>
              )}
            </div>
          </aside>

          {/* ── RIGHT: Exercise Area ── */}
          <div>
            {!exercise ? (
              /* Empty State */
              <div className="glass-card empty-state fade-in">
                <span className="material-symbols-outlined" style={{ fontSize: '4rem', opacity: 0.2 }}>headphones</span>
                <div>
                  <p style={{ fontSize: '1.125rem', fontWeight: 700, marginBottom: '0.5rem' }}>Ready to Listen</p>
                  <p style={{ fontSize: '0.875rem', maxWidth: '22rem' }}>
                    Choose a difficulty and topic on the left. Edge will speak and you&apos;ll test your comprehension.
                  </p>
                </div>
              </div>
            ) : (
              /* Exercise */
              <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                {/* Speaker Card */}
                <div className="glow-wrapper">
                  <div className="learning-card">
                    <div className="learning-card-mesh" />
                    <div style={{ textAlign: 'center', position: 'relative', zIndex: 10 }}>
                      <p className="edge-label" style={{ marginBottom: '0.5rem' }}>Listening Comprehension</p>
                      <h2 style={{ fontSize: 'clamp(1.5rem, 4vw, 2.5rem)', fontWeight: 900, letterSpacing: '-0.02em', marginBottom: '0.25rem' }}>
                        {exercise.topic || 'Listen to Edge'}
                      </h2>
                      <p className="section-label">{difficulty} difficulty</p>
                    </div>
                    <div style={{ marginTop: '2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.5rem', position: 'relative', zIndex: 10 }}>
                      <Spectrum active={isPlaying} />
                      <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                        {!isPlaying && <div className="talk-btn-ping" />}
                        <button
                          className={`talk-btn ${isPlaying ? 'talk-btn-recording' : 'talk-btn-idle'}`}
                          onClick={replayPassage}
                          disabled={loading}
                          aria-label="Play audio"
                        >
                          <span
                            className="material-symbols-outlined"
                            style={{ fontSize: '2rem', color: isPlaying ? '#fff' : 'var(--on-primary-container)', fontVariationSettings: "'FILL' 1" }}
                          >
                            {isPlaying ? 'graphic_eq' : 'volume_up'}
                          </span>
                        </button>
                      </div>
                      <div style={{ display: 'flex', gap: '0.75rem' }}>
                        <button className="btn btn-secondary" onClick={replaySlowPassage} disabled={isPlaying}>
                          <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>slow_motion_video</span>
                          Slow
                        </button>
                      </div>
                      <StatusBadge status={status} text={statusText} />
                    </div>
                  </div>
                </div>

                {/* Answer Card */}
                <div className="glass-card">
                  <h3 className="section-title" style={{ marginBottom: '0.75rem' }}>What did Edge talk about?</h3>
                  <textarea
                    className="textarea-glass"
                    placeholder="Type what you understood from Edge's speech..."
                    value={userAnswer}
                    onChange={(e) => setUserAnswer(e.target.value)}
                    disabled={!!result}
                  />
                  {!result && (
                    <button
                      className="btn btn-primary"
                      style={{ marginTop: '0.75rem', width: '100%' }}
                      onClick={submitAnswer}
                      disabled={loading || !userAnswer.trim()}
                    >
                      {loading ? 'Evaluating...' : 'Submit Answer'}
                    </button>
                  )}
                  {exercise.questions && exercise.questions.length > 0 && !result && (
                    <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--ghost-border)' }}>
                      <p className="section-label" style={{ marginBottom: '0.5rem' }}>Hints &mdash; think about:</p>
                      {exercise.questions.map((q, i) => (
                        <p key={i} style={{ fontSize: '0.8125rem', color: 'var(--on-surface-variant)', marginBottom: '0.25rem' }}>
                          &bull; {q}
                        </p>
                      ))}
                    </div>
                  )}
                </div>

                {/* Result Card */}
                {result && (
                  <div className="glass-card fade-in">
                    <h3 className="section-title" style={{ marginBottom: '1rem' }}>Result</h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', marginBottom: '1.25rem' }}>
                      <div className={`score-circle ${scoreClass}`}>{Math.round(result.score)}</div>
                      <div>
                        <p style={{ fontWeight: 700, fontSize: '1.125rem', marginBottom: '0.25rem' }}>
                          {result.is_correct ? 'Great Comprehension!' : 'Keep Practicing'}
                        </p>
                        <p style={{ fontSize: '0.875rem', color: 'var(--on-surface-variant)', lineHeight: 1.6 }}>
                          {result.feedback}
                        </p>
                      </div>
                    </div>
                    {result.missed_points && result.missed_points.length > 0 && (
                      <div style={{ marginBottom: '1rem', paddingBottom: '1rem', borderBottom: '1px solid var(--ghost-border)' }}>
                        <p className="section-label" style={{ marginBottom: '0.5rem' }}>Missed Points</p>
                        {result.missed_points.map((p, i) => (
                          <p key={i} style={{ fontSize: '0.8125rem', color: 'var(--on-surface-variant)', marginBottom: '0.25rem' }}>
                            &bull; {p}
                          </p>
                        ))}
                      </div>
                    )}
                    <button className="btn btn-secondary" onClick={() => setShowTranscript((s) => !s)}>
                      <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>
                        {showTranscript ? 'visibility_off' : 'visibility'}
                      </span>
                      {showTranscript ? 'Hide' : 'Show'} Transcript
                    </button>
                    {showTranscript && (
                      <div
                        className="fade-in"
                        style={{ marginTop: '1rem', padding: '1rem', background: 'var(--surface-container-lowest)', borderRadius: '0.75rem', fontSize: '0.875rem', lineHeight: 1.7, color: 'var(--on-surface-variant)' }}
                      >
                        {exercise.passage}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
