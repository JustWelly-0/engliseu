import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import TalkButton from '../components/TalkButton';
import StatusBadge from '../components/StatusBadge';
import WordDisplay from '../components/WordDisplay';
import Spectrum from '../components/Spectrum';
import ThemeToggle from '../components/ThemeToggle';
import ThinkingToggle from '../components/ThinkingToggle';
import SettingsModal from '../components/SettingsModal';
import { useAudioRecorder } from '../hooks/useAudioRecorder';
import { useAudioPlayer } from '../hooks/useAudioPlayer';
import {
  generateBeginnerExercise,
  compareAudio,
  correctPronunciation,
  synthesizeSpeech,
  synthesizeSlow,
} from '../services/api';

export default function Beginner() {
  const navigate = useNavigate();
  const { isRecording, startRecording, stopRecording } = useAudioRecorder();
  const { isPlaying, play } = useAudioPlayer();

  const [exercise, setExercise] = useState(null);
  const [currentWordIndex, setCurrentWordIndex] = useState(0);
  const [words, setWords] = useState([]);
  const [status, setStatus] = useState('idle');
  const [statusText, setStatusText] = useState('Ready to practice');
  const [correction, setCorrection] = useState('');
  const [streak, setStreak] = useState(0);
  const [loading, setLoading] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [model] = useState(() => localStorage.getItem('ebgliseu-model') || null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const loadExercise = useCallback(async () => {
    setLoading(true);
    setStatus('processing');
    setStatusText('Generating exercise...');
    try {
      const data = await generateBeginnerExercise(model, thinking);
      setExercise(data);
      const w = (data.words || []).map((item, i) => ({
        word: item.word,
        ipa: item.ipa,
        match: null,
        active: i === 0,
      }));
      setWords(w);
      setCurrentWordIndex(0);
      setCorrection('');
      setStatus('idle');
      setStatusText(`Say: "${w[0]?.word || data.sentence}"`);
    } catch {
      setStatus('idle');
      setStatusText('Error loading exercise. Check backend.');
    }
    setLoading(false);
  }, [model, thinking]);

  const handleTalk = useCallback(async () => {
    if (isRecording) {
      const blob = await stopRecording();
      if (!blob) return;

      setStatus('processing');
      setStatusText('Processing your speech...');

      try {
        const expected = words[currentWordIndex]?.word || '';
        const result = await compareAudio(blob, expected);
        const isCorrect = result.accuracy > 70;
        const updatedWords = [...words];
        updatedWords[currentWordIndex] = {
          ...updatedWords[currentWordIndex],
          match: isCorrect,
          active: false,
        };

        if (isCorrect) {
          setStreak((s) => s + 1);
          const nextIdx = currentWordIndex + 1;
          if (nextIdx < words.length) {
            updatedWords[nextIdx] = { ...updatedWords[nextIdx], active: true };
            setCurrentWordIndex(nextIdx);
            setCorrection('');
            setStatusText(`Say: "${updatedWords[nextIdx].word}"`);
            setStatus('idle');
          } else {
            setStatusText('All words correct! Say the full sentence.');
            setStatus('success');
          }
        } else {
          setStreak(0);
          try {
            const corr = await correctPronunciation(expected, result.actual, model, thinking);
            setCorrection(corr.correction);
          } catch {
            setCorrection('Try again \u2014 listen carefully to the pronunciation.');
          }
          setStatusText(`Try "${expected}" again`);
          setStatus('idle');
        }

        setWords(updatedWords);
      } catch {
        setStatus('idle');
        setStatusText('Error processing speech. Try again.');
      }
    } else {
      await startRecording();
      setStatus('recording');
      setStatusText('Listening...');
      setCorrection('');
    }
  }, [isRecording, stopRecording, startRecording, words, currentWordIndex, model, thinking]);

  const hearWord = useCallback(async (word) => {
    if (!word) return;
    try {
      const blob = await synthesizeSpeech(word);
      play(blob);
    } catch { /* ignore */ }
  }, [play]);

  const hearWordSlow = useCallback(async (word) => {
    if (!word) return;
    try {
      const blob = await synthesizeSlow(word);
      play(blob);
    } catch { /* ignore */ }
  }, [play]);

  const progress = words.length > 0
    ? Math.round((words.filter((w) => w.match === true).length / words.length) * 100)
    : 0;
  const completedCount = words.filter((w) => w.match === true).length;

  return (
    <>
      {/* Background */}
      <div className="bg-decoration">
        <div
          className="bg-blob bg-blob-secondary"
          style={{ top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: '50rem', height: '50rem' }}
        />
      </div>

      {/* Navbar */}
      <header className="header-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <button className="btn-icon" onClick={() => navigate('/')}>
            <span className="material-symbols-outlined">arrow_back_ios_new</span>
          </button>
          <div>
            <h1 className="navbar-title">Beginner</h1>
            <p className="navbar-subtitle">Build your foundation word by word</p>
          </div>
        </div>
        <div className="header-actions">
          {streak > 2 && <div className="header-streak">Streak: {streak} &#128293;</div>}
          <ThinkingToggle thinking={thinking} onToggle={() => setThinking((t) => !t)} />
          <button className="btn-icon" onClick={() => setSettingsOpen(true)} style={{ width: '2.5rem', height: '2.5rem' }}>
            <span className="material-symbols-outlined" style={{ fontSize: '1.25rem' }}>settings</span>
          </button>
          <ThemeToggle />
        </div>
      </header>

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />

      <main
        style={{
          flexGrow: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          padding: '5.5rem 1.5rem 1rem',
          maxWidth: '40rem',
          margin: '0 auto',
          height: '100vh',
          height: '100dvh',
          overflow: 'hidden',
        }}
      >
        {!exercise ? (
          /* ── Start screen ── */
          <div className="glow-wrapper" style={{ width: '100%', marginTop: '2rem' }}>
            <div className="learning-card">
              <div className="learning-card-mesh" />
              <div style={{ textAlign: 'center', position: 'relative', zIndex: 10 }}>
                <span
                  className="material-symbols-outlined"
                  style={{ fontSize: '4rem', color: 'var(--primary)', marginBottom: '1.5rem', display: 'block' }}
                >
                  school
                </span>
                <h1 style={{ fontSize: '2rem', fontWeight: 900, letterSpacing: '-0.03em', marginBottom: '0.5rem' }}>
                  Word Practice
                </h1>
                <p style={{ color: 'var(--on-surface-variant)', marginBottom: '2rem', lineHeight: 1.6 }}>
                  Practice pronunciation word by word. Edge will listen and help you improve.
                </p>
                <button
                  className="btn btn-primary"
                  onClick={loadExercise}
                  disabled={loading}
                  style={{ fontSize: '1rem', padding: '1rem 2.5rem' }}
                >
                  {loading ? 'Generating...' : 'Start Practice'}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* ── Progress ── */}
            <div style={{ width: '100%', marginBottom: '2rem' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'end',
                  marginBottom: '0.75rem',
                }}
              >
                <span className="section-label">Lesson Progress</span>
                <span style={{ color: 'var(--primary)', fontWeight: 700, fontSize: '0.875rem' }}>
                  {completedCount} / {words.length}
                </span>
              </div>
              <div className="progress-bar-track">
                <div className="progress-bar-fill" style={{ width: `${progress}%` }} />
              </div>
            </div>

            {/* ── Learning Card ── */}
            <div className="glow-wrapper" style={{ width: '100%' }}>
              <div className="learning-card">
                <div className="learning-card-mesh" />
                <div style={{ textAlign: 'center', position: 'relative', zIndex: 10 }}>
                  <p className="learning-word">
                    {words[currentWordIndex]?.word || exercise.sentence}
                  </p>
                  {words[currentWordIndex]?.ipa && (
                    <p className="learning-ipa">/{words[currentWordIndex].ipa}/</p>
                  )}
                </div>
                <div
                  style={{
                    marginTop: '2.5rem',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '1.5rem',
                    position: 'relative',
                    zIndex: 10,
                  }}
                >
                  <Spectrum active={isRecording || isPlaying} />
                  <TalkButton isRecording={isRecording} onClick={handleTalk} disabled={loading} />
                  <StatusBadge status={status} text={statusText} />
                </div>
              </div>
            </div>

            {/* ── Secondary Controls ── */}
            <div style={{ marginTop: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <button
                className="btn btn-secondary"
                onClick={() => hearWordSlow(words[currentWordIndex]?.word)}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '1.125rem' }}>
                  slow_motion_video
                </span>
                Hear Slow Audio
              </button>
              <button
                className="btn-icon"
                onClick={() => hearWord(words[currentWordIndex]?.word)}
                title="Hear word"
              >
                <span className="material-symbols-outlined">volume_up</span>
              </button>
            </div>

            {/* ── Feedback Card ── */}
            {correction && (
              <div className="feedback-card fade-in" style={{ width: '100%', marginTop: '1.5rem' }}>
                <div className="feedback-icon">
                  <span
                    className="material-symbols-outlined"
                    style={{ color: 'var(--secondary)', fontSize: '1.25rem' }}
                  >
                    auto_awesome
                  </span>
                </div>
                <div>
                  <p className="feedback-title">Edge's Tip</p>
                  <p className="feedback-text">{correction}</p>
                </div>
              </div>
            )}

            {/* ── Sentence & Words Card ── */}
            <div className="glass-card" style={{ width: '100%', marginTop: '1.5rem' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '1rem',
                }}
              >
                <h3 className="section-title">Sentence</h3>
                <button
                  className="btn btn-ghost"
                  onClick={loadExercise}
                  disabled={loading}
                  style={{ fontSize: '0.8125rem' }}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>
                    refresh
                  </span>
                  New
                </button>
              </div>
              <p
                style={{
                  color: 'var(--on-surface-variant)',
                  fontSize: '0.9375rem',
                  marginBottom: '1rem',
                  lineHeight: 1.6,
                }}
              >
                {exercise.sentence}
              </p>
              <WordDisplay words={words} />
              <div style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {words.map((w, i) => (
                  <button
                    key={i}
                    className="btn btn-ghost"
                    style={{ fontSize: '0.75rem', padding: '0.25rem 0.625rem' }}
                    onClick={() => hearWord(w.word)}
                    title={`Hear "${w.word}"`}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: '0.875rem' }}>
                      volume_up
                    </span>
                    {w.word}
                  </button>
                ))}
              </div>
            </div>

            {/* ── Encouragement Card ── */}
            {exercise.encouragement && !correction && (
              <div className="feedback-card" style={{ width: '100%', marginTop: '1rem' }}>
                <div className="feedback-icon">
                  <span
                    className="material-symbols-outlined"
                    style={{ color: 'var(--secondary)', fontSize: '1.25rem' }}
                  >
                    emoji_objects
                  </span>
                </div>
                <div>
                  <p className="feedback-title">Tip</p>
                  <p className="feedback-text">{exercise.encouragement}</p>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </>
  );
}
