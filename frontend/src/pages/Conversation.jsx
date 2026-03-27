import { useState, useCallback, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import TalkButton from '../components/TalkButton';
import StatusBadge from '../components/StatusBadge';
import WordDisplay from '../components/WordDisplay';
import Spectrum from '../components/Spectrum';
import ThemeToggle from '../components/ThemeToggle';
import ThinkingToggle from '../components/ThinkingToggle';
import { useAudioRecorder } from '../hooks/useAudioRecorder';
import { useAudioPlayer } from '../hooks/useAudioPlayer';
import {
  getTopics,
  generateScript,
  compareAudio,
  synthesizeSpeech,
  synthesizeSlow,
} from '../services/api';

export default function Conversation() {
  const location = useLocation();
  const level = location.pathname.replace('/', '');
  const navigate = useNavigate();
  const { isRecording, startRecording, stopRecording } = useAudioRecorder();
  const { isPlaying, play } = useAudioPlayer();

  const [topics, setTopics] = useState([]);
  const [customTopic, setCustomTopic] = useState('');
  const [script, setScript] = useState(null);
  const [currentTurnIndex, setCurrentTurnIndex] = useState(0);
  const [conversationLog, setConversationLog] = useState([]);
  const [comparisonResult, setComparisonResult] = useState(null);
  const [status, setStatus] = useState('idle');
  const [statusText, setStatusText] = useState('Choose a topic to start');
  const [loading, setLoading] = useState(false);
  const [topicSelected, setTopicSelected] = useState(false);
  const [selectedTopicId, setSelectedTopicId] = useState(null);
  const [thinking, setThinking] = useState(false);
  const [model] = useState(() => localStorage.getItem('ebgliseu-model') || null);
  const [drawerOpen, setDrawerOpen] = useState(true);

  const logEndRef = useRef(null);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversationLog]);

  const loadTopics = useCallback(async () => {
    try {
      const data = await getTopics(level);
      setTopics(data.topics || []);
    } catch {
      setTopics([]);
    }
  }, [level]);

  useEffect(() => {
    loadTopics();
  }, [loadTopics]);

  const startConversation = useCallback(
    async (topicId, topicTitle) => {
      setLoading(true);
      setStatus('processing');
      setStatusText('Generating conversation script...');
      setSelectedTopicId(topicId);
      try {
        const data = await generateScript(level, topicId, customTopic || topicTitle, model, thinking);
        setScript(data);
        setCurrentTurnIndex(0);
        setConversationLog([]);
        setComparisonResult(null);
        setTopicSelected(true);
        setDrawerOpen(false);

        if (data.turns && data.turns[0]?.role === 'agent') {
          setStatusText('Edge is speaking...');
          const blob = await synthesizeSpeech(data.turns[0].text);
          play(blob);
          setConversationLog([{ role: 'agent', text: data.turns[0].text }]);
          setCurrentTurnIndex(1);
          setStatus('idle');
          setStatusText('Your turn \u2014 tap to talk');
        } else if (data.turns && data.turns[0]?.role === 'user') {
          setStatus('idle');
          setStatusText('Your turn \u2014 tap to talk');
        }
      } catch {
        setStatus('idle');
        setStatusText('Error generating script. Try again.');
        setSelectedTopicId(null);
      }
      setLoading(false);
    },
    [level, customTopic, model, thinking, play],
  );

  const handleTalk = useCallback(async () => {
    if (!script || !script.turns) return;

    if (isRecording) {
      const blob = await stopRecording();
      if (!blob) return;

      setStatus('processing');
      setStatusText('Processing your speech...');

      const currentTurn = script.turns[currentTurnIndex];
      if (!currentTurn) return;

      try {
        const result = await compareAudio(blob, currentTurn.text);
        setComparisonResult(result);

        setConversationLog((prev) => [
          ...prev,
          {
            role: 'user',
            text: result.actual,
            expected: currentTurn.text,
            accuracy: result.accuracy,
          },
        ]);

        const nextIdx = currentTurnIndex + 1;
        if (nextIdx < script.turns.length) {
          const nextTurn = script.turns[nextIdx];
          if (nextTurn.role === 'agent') {
            setStatusText('Edge is speaking...');
            setStatus('processing');
            const ttsBlob = await synthesizeSpeech(nextTurn.text);
            play(ttsBlob);
            setConversationLog((prev) => [...prev, { role: 'agent', text: nextTurn.text }]);
            setCurrentTurnIndex(nextIdx + 1);
            setStatus('idle');
            setStatusText('Your turn \u2014 tap to talk');
          } else {
            setCurrentTurnIndex(nextIdx);
            setStatus('idle');
            setStatusText('Your turn \u2014 tap to talk');
          }
        } else {
          setStatus('success');
          setStatusText('Conversation complete! Great job!');
        }
      } catch {
        setStatus('idle');
        setStatusText('Error processing. Try again.');
      }
    } else {
      await startRecording();
      setStatus('recording');
      setStatusText('Listening...');
      setComparisonResult(null);
    }
  }, [isRecording, stopRecording, startRecording, script, currentTurnIndex, play]);

  const replaySlow = useCallback(
    async (text) => {
      try {
        const blob = await synthesizeSlow(text);
        play(blob);
      } catch {
        /* ignore */
      }
    },
    [play],
  );

  const resetConversation = useCallback(() => {
    setTopicSelected(false);
    setSelectedTopicId(null);
    setScript(null);
    setConversationLog([]);
    setComparisonResult(null);
    setStatus('idle');
    setStatusText('Choose a topic to start');
    setCustomTopic('');
    setDrawerOpen(true);
  }, []);

  const currentTurn = script?.turns?.[currentTurnIndex];
  const isAdvanced = level === 'advanced';

  return (
    <>
      {/* Background */}
      <div className="bg-decoration">
        <div
          className="bg-blob bg-blob-primary"
          style={{ top: '25%', left: '-10%', width: '38rem', height: '38rem' }}
        />
        <div
          className="bg-blob bg-blob-secondary"
          style={{ bottom: 0, right: 0, width: '50rem', height: '50rem' }}
        />
      </div>

      {/* Navbar */}
      <header className="header-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <button className="btn-icon" onClick={() => navigate('/')}>
            <span className="material-symbols-outlined">arrow_back_ios_new</span>
          </button>
          <div>
            <h1 className="navbar-title">{isAdvanced ? 'Advanced' : 'Intermediate'}</h1>
            <p className="navbar-subtitle">
              {isAdvanced ? 'Complex conversations on deep topics' : 'Everyday conversation practice'}
            </p>
          </div>
        </div>
        <div className="header-actions">
          <ThinkingToggle thinking={thinking} onToggle={() => setThinking((t) => !t)} />
          <ThemeToggle />
        </div>
      </header>

      <main className="app-layout">
        {/* ── Edge Hero with Topic Drawer ── */}
        <section className="edge-section" style={{ position: 'relative', overflow: 'hidden' }}>
          <div className="edge-section-gradient" />
          <div style={{ position: 'relative', zIndex: 10, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.5rem' }}>
            <div>
              <p className="edge-label">{topicSelected ? 'Active Session' : 'Choose a Topic'}</p>
              <h1 className="edge-title">Edge</h1>
            </div>
            <Spectrum active={isRecording || isPlaying} />
            <TalkButton
              isRecording={isRecording}
              onClick={handleTalk}
              disabled={!topicSelected || loading || !currentTurn || currentTurn.role !== 'user'}
            />
            <StatusBadge status={status} text={statusText} />
            <div className="edge-status">
              <div className="edge-dots">
                <span className="edge-dot" />
                <span className="edge-dot" />
                <span className="edge-dot" />
              </div>
              <span className="edge-status-text">
                {status === 'recording' ? 'Listening...' : status === 'processing' ? 'Processing...' : 'Ready'}
              </span>
            </div>
            {topicSelected && !drawerOpen && (
              <button className="btn btn-ghost" style={{ fontSize: '0.8125rem' }} onClick={() => setDrawerOpen(true)}>
                <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>tune</span>
                Change Topic
              </button>
            )}
          </div>

          {/* Topic Drawer Overlay */}
          <div className={`topic-drawer${drawerOpen ? ' topic-drawer-open' : ''}`}>
            <div className="topic-drawer-content">
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '0.25rem' }}>Pick a Topic</h2>
              <p style={{ fontSize: '0.8125rem', color: 'var(--on-surface-variant)', marginBottom: '1.5rem' }}>
                Enter your own or choose from suggestions
              </p>
              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem', width: '100%', maxWidth: '24rem' }}>
                <input
                  className="input-glass"
                  placeholder="e.g. Weekend plans..."
                  value={customTopic}
                  onChange={(e) => setCustomTopic(e.target.value)}
                  onKeyDown={(e) =>
                    e.key === 'Enter' && customTopic.trim() && !loading && startConversation('custom', customTopic)
                  }
                  style={{ flex: 1 }}
                />
                <button
                  className="btn btn-primary"
                  disabled={!customTopic.trim() || loading}
                  onClick={() => startConversation('custom', customTopic)}
                >
                  {loading ? '...' : 'Go'}
                </button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'center', maxWidth: '32rem' }}>
                {topics.map((t) => (
                  <button
                    key={t.id}
                    className={`topic-card${selectedTopicId === t.id ? ' topic-card-active' : ''}`}
                    onClick={() => startConversation(t.id, t.title)}
                    disabled={loading}
                    style={{ padding: '0.625rem 1rem' }}
                  >
                    <p className="topic-card-title">{t.title}</p>
                  </button>
                ))}
              </div>
              {topicSelected && (
                <button className="btn btn-ghost" style={{ marginTop: '1.25rem' }} onClick={() => setDrawerOpen(false)}>
                  Close
                </button>
              )}
            </div>
          </div>
        </section>

        {/* ── Content Grid ── */}
        <div className="conversation-grid" style={{ marginTop: '1.5rem' }}>
          {/* Conversation Log */}
          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', maxHeight: '32rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', paddingBottom: '1rem', borderBottom: '1px solid var(--ghost-border)' }}>
              <h3 className="section-title">Conversation</h3>
              <span className="material-symbols-outlined" style={{ color: 'var(--outline)' }}>history</span>
            </div>
            <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {conversationLog.length === 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', padding: '3rem 1rem', color: 'var(--outline)', textAlign: 'center' }}>
                  <span className="material-symbols-outlined" style={{ fontSize: '2.5rem', opacity: 0.3 }}>chat</span>
                  <p style={{ fontSize: '0.8125rem' }}>
                    {topicSelected ? 'Conversation will appear here...' : 'Pick a topic to start'}
                  </p>
                </div>
              ) : (
                conversationLog.map((turn, i) => (
                  <div key={i} className={`chat-bubble ${turn.role === 'agent' ? 'chat-bubble-agent' : 'chat-bubble-user'} fade-in`}>
                    <p className="chat-text">{turn.text}</p>
                    {turn.accuracy != null && (
                      <p className="chat-meta" style={{ marginTop: '0.25rem' }}>Accuracy: {turn.accuracy}%</p>
                    )}
                    {turn.role === 'agent' && (
                      <button
                        className="btn btn-ghost"
                        style={{ fontSize: '0.6875rem', padding: '0.125rem 0.5rem', marginTop: '0.375rem' }}
                        onClick={() => replaySlow(turn.text)}
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: '0.875rem' }}>slow_motion_video</span>
                        Slow replay
                      </button>
                    )}
                    <p className="chat-meta">{turn.role === 'agent' ? 'Edge' : 'You'}</p>
                  </div>
                ))
              )}
              <div ref={logEndRef} />
            </div>
          </div>

          {/* Script & Pronunciation + Feedback */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div className="glass-card" style={{ flex: 1 }}>
              <h3 className="section-title" style={{ marginBottom: '1rem' }}>Script & Pronunciation</h3>
              {!topicSelected ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', padding: '2rem 1rem', color: 'var(--outline)', textAlign: 'center' }}>
                  <span className="material-symbols-outlined" style={{ fontSize: '2rem', opacity: 0.3 }}>description</span>
                  <p style={{ fontSize: '0.8125rem' }}>Select a topic above to see the script</p>
                </div>
              ) : currentTurn && currentTurn.role === 'user' ? (
                <>
                  <p className="section-label" style={{ marginBottom: '0.5rem' }}>Say this:</p>
                  <p style={{ fontSize: '1.125rem', fontWeight: 600, lineHeight: 1.8, color: 'var(--on-surface)' }}>
                    &ldquo;{currentTurn.text}&rdquo;
                  </p>
                  {currentTurn.words && currentTurn.words.length > 0 && (
                    <div style={{ marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid var(--ghost-border)' }}>
                      <p className="section-label" style={{ marginBottom: '0.5rem' }}>Word Breakdown</p>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem 1rem' }}>
                        {currentTurn.words.map((w, i) => (
                          <span key={i} style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: '0.125rem' }}>
                            <span style={{ fontWeight: 600, fontSize: '0.9375rem' }}>{w.word}</span>
                            {w.ipa && <span className="word-ipa" style={{ fontSize: '0.625rem' }}>/{w.ipa}/</span>}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {comparisonResult && (
                    <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid var(--ghost-border)' }}>
                      <p className="section-label" style={{ marginBottom: '0.75rem' }}>
                        Your pronunciation ({comparisonResult.accuracy}%)
                      </p>
                      <WordDisplay words={comparisonResult.comparison} />
                    </div>
                  )}
                </>
              ) : status === 'success' ? (
                <div style={{ textAlign: 'center', padding: '2rem 0' }}>
                  <span className="material-symbols-outlined" style={{ fontSize: '3rem', color: 'var(--success)', marginBottom: '1rem', display: 'block' }}>celebration</span>
                  <p style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '0.5rem' }}>Conversation Complete!</p>
                  <p style={{ color: 'var(--on-surface-variant)', fontSize: '0.875rem' }}>Great job! Pick a new topic to keep practicing.</p>
                </div>
              ) : (
                <p style={{ color: 'var(--outline)', fontSize: '0.875rem' }}>Wait for Edge to finish speaking...</p>
              )}
            </div>

            <div className="feedback-card">
              <div className="feedback-icon">
                <span className="material-symbols-outlined" style={{ color: 'var(--secondary)', fontVariationSettings: "'FILL' 1" }}>lightbulb</span>
              </div>
              <div>
                <p className="feedback-title">AI Feedback</p>
                <p className="feedback-text">
                  {comparisonResult
                    ? comparisonResult.accuracy >= 80
                      ? 'Excellent pronunciation! Keep up the good work.'
                      : 'Focus on the highlighted words. Try speaking more slowly and clearly.'
                    : 'Speak naturally and clearly. Edge analyzes your pronunciation in real-time.'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {topicSelected && (
          <div style={{ marginTop: '1.5rem', textAlign: 'center' }}>
            <button className="btn btn-secondary" onClick={resetConversation}>
              <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>refresh</span>
              New Topic
            </button>
          </div>
        )}
      </main>
    </>
  );
}
