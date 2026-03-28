import { useState, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Spectrum from '../components/Spectrum';
import StatusBadge from '../components/StatusBadge';
import ThemeToggle from '../components/ThemeToggle';
import ThinkingToggle from '../components/ThinkingToggle';
import SettingsModal from '../components/SettingsModal';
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
  const [model] = useState(() => localStorage.getItem('engliseu-model') || null);
  const [selectedTopicId, setSelectedTopicId] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);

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
        setDrawerOpen(false);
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
    } catch { /* ignore */ }
  }, [exercise, play]);

  const replaySlowPassage = useCallback(async () => {
    if (!exercise) return;
    try {
      const blob = await synthesizeSlow(exercise.passage);
      play(blob);
    } catch { /* ignore */ }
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
      setStatusText(data.is_correct ? 'Great comprehension!' : 'Keep practicing your listening.');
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
    setDrawerOpen(true);
  }, []);

  const filteredTopics = topics.filter((t) => !t.difficulty || t.difficulty === difficulty);
  const scoreClass = result?.score >= 80 ? 'score-high' : result?.score >= 50 ? 'score-medium' : 'score-low';

  return (
    <>
      {/* Background */}
      <div className="bg-decoration">
        <div className="bg-blob bg-blob-secondary" style={{ top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: '50rem', height: '50rem' }} />
      </div>

      {/* Header */}
      <header className="header-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <button className="btn-icon" onClick={() => navigate('/')}>
            <span className="material-symbols-outlined">arrow_back_ios_new</span>
          </button>
          <div>
            <h1 className="navbar-title">Listening</h1>
            <p className="navbar-subtitle">Listen to Edge and test your comprehension</p>
          </div>
        </div>
        <div className="header-actions">
          <ThinkingToggle thinking={thinking} onToggle={() => setThinking((t) => !t)} />
          <button className="btn-icon" onClick={() => setSettingsOpen(true)} style={{ width: '2.5rem', height: '2.5rem' }}>
            <span className="material-symbols-outlined" style={{ fontSize: '1.25rem' }}>settings</span>
          </button>
          <ThemeToggle />
        </div>
      </header>

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />

      <main className="app-layout-full">
        {/* ── Speaker Section with Topic Drawer ── */}
        <section className="edge-section" style={{ position: 'relative', overflow: 'hidden', flexShrink: 0 }}>
          <div className="edge-section-gradient" />
          <div style={{ position: 'relative', zIndex: 10, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ textAlign: 'center' }}>
              <p className="edge-label">{exercise ? (exercise.topic || 'Listening Exercise') : 'Choose a Topic'}</p>
              <h1 className="edge-title" style={{ fontSize: 'clamp(1.5rem, 3vw, 2rem)' }}>Edge</h1>
            </div>
            <Spectrum active={isPlaying} />
            <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
              {exercise && !isPlaying && <div className="talk-btn-ping" />}
              <button
                className={`talk-btn ${isPlaying ? 'talk-btn-recording' : 'talk-btn-idle'}`}
                onClick={replayPassage}
                disabled={loading || !exercise}
                aria-label="Play audio"
              >
                <span className="material-symbols-outlined" style={{ fontSize: '2rem', color: isPlaying ? '#fff' : 'var(--on-primary-container)', fontVariationSettings: "'FILL' 1" }}>
                  {isPlaying ? 'graphic_eq' : 'volume_up'}
                </span>
              </button>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {exercise && (
                <button className="btn btn-secondary" onClick={replaySlowPassage} disabled={isPlaying} style={{ fontSize: '0.75rem', padding: '0.375rem 0.75rem' }}>
                  <span className="material-symbols-outlined" style={{ fontSize: '0.875rem' }}>slow_motion_video</span>
                  Slow
                </button>
              )}
            </div>
            <StatusBadge status={status} text={statusText} />
            {exercise && !drawerOpen && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
                <div className="mode-toggle">
                  {['easy', 'medium', 'hard'].map((d) => (
                    <button key={d} className={`mode-toggle-btn${difficulty === d ? ' active' : ''}`} onClick={() => setDifficulty(d)} style={{ textTransform: 'capitalize' }}>
                      {d}
                    </button>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button className="btn btn-ghost" style={{ fontSize: '0.75rem' }} onClick={() => setDrawerOpen(true)}>
                    <span className="material-symbols-outlined" style={{ fontSize: '0.875rem' }}>tune</span>
                    Change Topic
                  </button>
                  <button className="btn btn-ghost" style={{ fontSize: '0.75rem' }} onClick={resetExercise}>
                    <span className="material-symbols-outlined" style={{ fontSize: '0.875rem' }}>refresh</span>
                    New Exercise
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Topic Drawer Overlay */}
          <div className={`topic-drawer${drawerOpen ? ' topic-drawer-open' : ''}`}>
            <div className="topic-drawer-content">
              <h2 style={{ fontSize: '1.125rem', fontWeight: 800, marginBottom: '0.25rem' }}>Pick a Topic</h2>
              <p style={{ fontSize: '0.75rem', color: 'var(--on-surface-variant)', marginBottom: '0.75rem' }}>Choose a topic to start your listening exercise</p>
              {/* Difficulty toggle inside drawer */}
              <div className="mode-toggle" style={{ marginBottom: '1rem' }}>
                {['easy', 'medium', 'hard'].map((d) => (
                  <button key={d} className={`mode-toggle-btn${difficulty === d ? ' active' : ''}`} onClick={() => setDifficulty(d)} style={{ textTransform: 'capitalize' }}>
                    {d}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'center', maxWidth: '32rem', maxHeight: '10rem', overflowY: 'auto' }}>
                {filteredTopics.length === 0 ? (
                  <p style={{ fontSize: '0.8125rem', color: 'var(--outline)' }}>No topics for this difficulty.</p>
                ) : (
                  filteredTopics.map((t) => (
                    <button
                      key={t.id}
                      className={`topic-card${selectedTopicId === t.id ? ' topic-card-active' : ''}`}
                      onClick={() => startExercise(t.title, t.id)}
                      disabled={loading}
                      style={{ padding: '0.5rem 0.875rem' }}
                    >
                      <p className="topic-card-title" style={{ fontSize: '0.8125rem' }}>{t.title}</p>
                    </button>
                  ))
                )}
              </div>
              {exercise && (
                <button className="btn btn-ghost" style={{ marginTop: '1rem' }} onClick={() => setDrawerOpen(false)}>Close</button>
              )}
            </div>
          </div>
        </section>

        {/* ── Content Grid ── */}
        <div className="conversation-grid" style={{ marginTop: '1rem', flex: 1, minHeight: 0 }}>
          {/* Your Answer */}
          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <h3 className="section-title" style={{ fontSize: '1rem', marginBottom: '0.75rem' }}>Your Answer</h3>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
              {!exercise ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', padding: '2rem 1rem', color: 'var(--outline)', textAlign: 'center', flex: 1 }}>
                  <span className="material-symbols-outlined" style={{ fontSize: '2rem', opacity: 0.3 }}>headphones</span>
                  <p style={{ fontSize: '0.8125rem' }}>Pick a topic to start a listening exercise</p>
                </div>
              ) : (
                <>
                  <textarea
                    className="textarea-glass"
                    placeholder="Type what you understood from Edge's speech..."
                    value={userAnswer}
                    onChange={(e) => setUserAnswer(e.target.value)}
                    disabled={!!result}
                    style={{ flex: 1, minHeight: '5rem', resize: 'none' }}
                  />
                  {!result && (
                    <button className="btn btn-primary" style={{ marginTop: '0.75rem', width: '100%' }} onClick={submitAnswer} disabled={loading || !userAnswer.trim()}>
                      {loading ? 'Evaluating...' : 'Submit Answer'}
                    </button>
                  )}
                  {exercise.questions && exercise.questions.length > 0 && !result && (
                    <div style={{ marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid var(--ghost-border)' }}>
                      <p className="section-label" style={{ marginBottom: '0.375rem' }}>Hints:</p>
                      {exercise.questions.map((q, i) => (
                        <p key={i} style={{ fontSize: '0.75rem', color: 'var(--on-surface-variant)', marginBottom: '0.125rem' }}>&bull; {q}</p>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Result */}
          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <h3 className="section-title" style={{ fontSize: '1rem', marginBottom: '0.75rem' }}>Result</h3>
            <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
              {!result ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', padding: '2rem 1rem', color: 'var(--outline)', textAlign: 'center', flex: 1 }}>
                  <span className="material-symbols-outlined" style={{ fontSize: '2rem', opacity: 0.3 }}>quiz</span>
                  <p style={{ fontSize: '0.8125rem' }}>{exercise ? 'Submit your answer to see results' : 'Results will appear here'}</p>
                </div>
              ) : (
                <div className="fade-in">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
                    <div className={`score-circle ${scoreClass}`} style={{ width: '3.5rem', height: '3.5rem', fontSize: '1.125rem' }}>
                      {Math.round(result.score)}
                    </div>
                    <div>
                      <p style={{ fontWeight: 700, fontSize: '1rem', marginBottom: '0.125rem' }}>
                        {result.is_correct ? 'Great Comprehension!' : 'Keep Practicing'}
                      </p>
                      <p style={{ fontSize: '0.8125rem', color: 'var(--on-surface-variant)', lineHeight: 1.5 }}>{result.feedback}</p>
                    </div>
                  </div>
                  {result.missed_points && result.missed_points.length > 0 && (
                    <div style={{ marginBottom: '0.75rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--ghost-border)' }}>
                      <p className="section-label" style={{ marginBottom: '0.375rem' }}>Missed Points</p>
                      {result.missed_points.map((p, i) => (
                        <p key={i} style={{ fontSize: '0.75rem', color: 'var(--on-surface-variant)', marginBottom: '0.125rem' }}>&bull; {p}</p>
                      ))}
                    </div>
                  )}
                  <button className="btn btn-secondary" style={{ fontSize: '0.8125rem' }} onClick={() => setShowTranscript((s) => !s)}>
                    <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>{showTranscript ? 'visibility_off' : 'visibility'}</span>
                    {showTranscript ? 'Hide' : 'Show'} Transcript
                  </button>
                  {showTranscript && (
                    <div className="fade-in" style={{ marginTop: '0.75rem', padding: '0.75rem', background: 'var(--surface-container-lowest)', borderRadius: '0.75rem', fontSize: '0.8125rem', lineHeight: 1.6, color: 'var(--on-surface-variant)' }}>
                      {exercise.passage}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
