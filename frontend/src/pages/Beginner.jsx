import { useState, useCallback, useEffect } from 'react';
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
  const [sentences, setSentences] = useState([]);
  const [currentSentenceIndex, setCurrentSentenceIndex] = useState(0);
  const [currentWordIndex, setCurrentWordIndex] = useState(0);
  const [words, setWords] = useState([]);
  const [sentenceMode, setSentenceMode] = useState(false);
  const [status, setStatus] = useState('idle');
  const [statusText, setStatusText] = useState('Ready to practice');
  const [correction, setCorrection] = useState('');
  const [streak, setStreak] = useState(0);
  const [loading, setLoading] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [model] = useState(() => localStorage.getItem('engliseu-model') || null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const initSentence = useCallback((sentenceData, index) => {
    const w = (sentenceData.words || []).map((item, i) => ({
      word: item.word,
      ipa: item.ipa,
      match: null,
      active: i === 0,
    }));
    setWords(w);
    setCurrentWordIndex(0);
    setCurrentSentenceIndex(index);
    setSentenceMode(false);
    setCorrection('');
    if (w.length > 0) {
      setStatusText(`Say: "${w[0]?.word}"`);
    } else {
      setSentenceMode(true);
      setStatusText(`Say: "${sentenceData.sentence}"`);
    }
    setStatus('idle');
  }, []);

  const loadExercise = useCallback(async () => {
    setLoading(true);
    setStatus('processing');
    setStatusText('Generating story...');
    try {
      const data = await generateBeginnerExercise(model, thinking);
      setExercise(data);
      const sents = data.sentences || [];
      setSentences(sents);
      if (sents.length > 0) {
        initSentence(sents[0], 0);
      }
    } catch {
      setStatus('idle');
      setStatusText('Error loading exercise. Check backend.');
    }
    setLoading(false);
  }, [model, thinking, initSentence]);

  /* Auto-load exercise on mount */
  useEffect(() => {
    loadExercise();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleTalk = useCallback(async () => {
    if (isRecording) {
      const blob = await stopRecording();
      if (!blob) return;

      setStatus('processing');
      setStatusText('Processing your speech...');

      try {
        if (sentenceMode) {
          /* ── Sentence mode: compare against full sentence ── */
          const fullSentence = sentences[currentSentenceIndex]?.sentence || '';
          const result = await compareAudio(blob, fullSentence);
          const isCorrect = result.accuracy > 50;

          if (isCorrect) {
            setStreak((s) => s + 1);
            const nextSentIdx = currentSentenceIndex + 1;
            if (nextSentIdx < sentences.length) {
              setStatusText('Great! Moving to next sentence...');
              setStatus('success');
              setTimeout(() => initSentence(sentences[nextSentIdx], nextSentIdx), 800);
            } else {
              setStatus('success');
              setStatusText('Story complete! Amazing job!');
            }
          } else {
            setStreak(0);
            setCorrection('Try saying the full sentence again. Speak clearly and at a steady pace.');
            setStatusText(`Try the sentence again`);
            setStatus('idle');
          }
        } else {
          /* ── Word mode: compare against current word ── */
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
              /* All words done → switch to sentence mode */
              setSentenceMode(true);
              setStatusText(`Now say the full sentence!`);
              setStatus('idle');
              setCorrection('');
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
        }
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
  }, [isRecording, stopRecording, startRecording, words, currentWordIndex, sentenceMode, sentences, currentSentenceIndex, model, thinking, initSentence]);

  const hearWord = useCallback(async (text) => {
    if (!text) return;
    try {
      const blob = await synthesizeSpeech(text);
      play(blob);
    } catch { /* ignore */ }
  }, [play]);

  const hearWordSlow = useCallback(async (text) => {
    if (!text) return;
    try {
      const blob = await synthesizeSlow(text);
      play(blob);
    } catch { /* ignore */ }
  }, [play]);

  const completedWords = words.filter((w) => w.match === true).length;
  const completedSentences = currentSentenceIndex + (sentenceMode && status === 'success' ? 1 : 0);
  const totalProgress = sentences.length > 0
    ? Math.round(((currentSentenceIndex + (completedWords / Math.max(words.length, 1))) / sentences.length) * 100)
    : 0;

  const currentSentence = sentences[currentSentenceIndex];
  const displayText = sentenceMode
    ? (currentSentence?.sentence || '')
    : (words[currentWordIndex]?.word || currentSentence?.sentence || '');
  const displayIpa = !sentenceMode ? words[currentWordIndex]?.ipa : null;

  return (
    <>
      {/* Background */}
      <div className="bg-decoration">
        <div className="bg-blob bg-blob-secondary" style={{ top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: '50rem', height: '50rem' }} />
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

      <main className="app-layout-full">
        {/* Loading overlay modal */}
        {loading && (
          <div style={{
            position: 'fixed', inset: 0, zIndex: 60,
            background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <div className="glass-card" style={{ textAlign: 'center', padding: '2rem 3rem' }}>
              <span className="material-symbols-outlined" style={{ fontSize: '2rem', color: 'var(--primary)', marginBottom: '0.75rem', display: 'block', animation: 'pulse-dot 1.5s ease-in-out infinite' }}>auto_awesome</span>
              <p style={{ fontWeight: 700, fontSize: '1rem', marginBottom: '0.25rem' }}>Generating Story...</p>
              <p style={{ color: 'var(--on-surface-variant)', fontSize: '0.8125rem' }}>Edge is crafting a practice story for you</p>
            </div>
          </div>
        )}

        {!exercise && !loading ? (
          /* ── Empty state while no exercise yet ── */
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <StatusBadge status="idle" text="Ready to practice" />
          </div>
        ) : exercise ? (
          <>
            {/* ── Progress bar ── */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <span className="section-label">{exercise.story_title || 'Story'}</span>
              <span style={{ color: 'var(--primary)', fontWeight: 700, fontSize: '0.8125rem' }}>
                Sentence {currentSentenceIndex + 1} / {sentences.length}
              </span>
            </div>
            <div className="progress-bar-track" style={{ marginBottom: '0.75rem' }}>
              <div className="progress-bar-fill" style={{ width: `${totalProgress}%` }} />
            </div>

            {/* ── Grid layout ── */}
            <div className="beginner-grid">
              {/* Left: Learning Card (Edge) with controls inside */}
              <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
                <div className="learning-card" style={{ flex: 1 }}>
                  <div className="learning-card-mesh" />
                  <div style={{ textAlign: 'center', position: 'relative', zIndex: 10 }}>
                    {sentenceMode && (
                      <div className="badge" style={{ marginBottom: '0.75rem', background: 'var(--primary-container)', color: 'var(--on-primary-container)' }}>Full Sentence</div>
                    )}
                    <p className="learning-word" style={sentenceMode ? { fontSize: 'clamp(1.25rem, 3vw, 2rem)', lineHeight: 1.4 } : {}}>
                      {displayText}
                    </p>
                    {displayIpa && <p className="learning-ipa">/{displayIpa}/</p>}
                  </div>
                  <div style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem', position: 'relative', zIndex: 10 }}>
                    <Spectrum active={isRecording || isPlaying} />
                    <TalkButton isRecording={isRecording} onClick={handleTalk} disabled={loading} />
                    <StatusBadge status={status} text={statusText} />
                  </div>
                  {/* Controls inside edge card */}
                  <div style={{ marginTop: '2rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', position: 'relative', zIndex: 10 }}>
                    <button className="btn btn-secondary" style={{ fontSize: '0.8125rem' }} onClick={() => hearWordSlow(sentenceMode ? currentSentence?.sentence : words[currentWordIndex]?.word)}>
                      <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>slow_motion_video</span>
                      Slow
                    </button>
                    <button className="btn-icon" onClick={() => hearWord(sentenceMode ? currentSentence?.sentence : words[currentWordIndex]?.word)} title="Hear audio">
                      <span className="material-symbols-outlined">volume_up</span>
                    </button>
                    <button className="btn btn-ghost" onClick={loadExercise} disabled={loading} style={{ fontSize: '0.8125rem' }}>
                      <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>refresh</span>
                      New Story
                    </button>
                  </div>
                </div>
              </div>

              {/* Right: Edge Tip + Story + Words */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', minHeight: 0, overflow: 'hidden' }}>
                {/* Edge's Tip — always visible */}
                <div className="feedback-card" style={{ flexShrink: 0 }}>
                  <div className="feedback-icon">
                    <span className="material-symbols-outlined" style={{ color: 'var(--secondary)', fontSize: '1.125rem' }}>auto_awesome</span>
                  </div>
                  <div>
                    <p className="feedback-title">Edge's Tip</p>
                    <p className="feedback-text">{correction || (sentenceMode ? 'Say the full sentence clearly and at a steady pace.' : 'Listen to each word and repeat it. Tap the mic when ready!')}</p>
                  </div>
                </div>

                {/* Story Progress */}
                <div className="glass-card" style={{ overflow: 'auto', flex: '1 1 auto' }}>
                  <h3 className="section-title" style={{ fontSize: '0.9375rem', marginBottom: '0.75rem' }}>Story</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {sentences.map((s, i) => {
                      const isDone = i < currentSentenceIndex || (i === currentSentenceIndex && sentenceMode && status === 'success' && currentSentenceIndex === sentences.length - 1);
                      const isCurrent = i === currentSentenceIndex;
                      return (
                        <div key={i} style={{
                          display: 'flex', gap: '0.75rem', alignItems: 'flex-start',
                          padding: '0.625rem 0.75rem', borderRadius: '0.5rem',
                          background: isCurrent ? 'var(--primary-container)' : 'transparent',
                          opacity: !isCurrent && !isDone ? 0.5 : 1,
                          transition: 'all 0.2s',
                        }}>
                          <span className="material-symbols-outlined" style={{ fontSize: '1.125rem', marginTop: '0.125rem', color: isDone ? 'var(--success)' : isCurrent ? 'var(--on-primary-container)' : 'var(--outline)', fontVariationSettings: "'FILL' 1" }}>
                            {isDone ? 'check_circle' : isCurrent ? 'play_circle' : 'circle'}
                          </span>
                          <p style={{ fontSize: '0.8125rem', lineHeight: 1.5, color: isCurrent ? 'var(--on-primary-container)' : 'var(--on-surface-variant)' }}>
                            {s.sentence}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Words Grid */}
                <div className="glass-card" style={{ overflow: 'auto', flex: '1 1 auto', minHeight: 0 }}>
                  <h3 className="section-title" style={{ fontSize: '0.9375rem', marginBottom: '0.75rem' }}>
                    {sentenceMode ? 'All Words Complete!' : 'Words'}
                  </h3>
                  <WordDisplay words={words} />
                  <div style={{ marginTop: '0.75rem', display: 'flex', gap: '0.375rem', flexWrap: 'wrap' }}>
                    {words.map((w, i) => (
                      <button key={i} className="btn btn-ghost" style={{ fontSize: '0.6875rem', padding: '0.1875rem 0.5rem' }} onClick={() => hearWord(w.word)} title={`Hear "${w.word}"`}>
                        <span className="material-symbols-outlined" style={{ fontSize: '0.8125rem' }}>volume_up</span>
                        {w.word}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : null}
      </main>
    </>
  );
}
