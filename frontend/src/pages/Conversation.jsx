import { useState, useCallback, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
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
  getTopics,
  generateScript,
  generateResponse,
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
  const [model] = useState(() => localStorage.getItem('engliseu-model') || null);
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [convMode, setConvMode] = useState(() => localStorage.getItem('engliseu-conv-mode') || 'one-shot');
  const [activeTopic, setActiveTopic] = useState('');

  const logEndRef = useRef(null);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversationLog]);

  useEffect(() => {
    localStorage.setItem('engliseu-conv-mode', convMode);
  }, [convMode]);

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

  /* ── One-shot mode: generate full script ── */
  const startOneShot = useCallback(
    async (topicId, topicTitle) => {
      setLoading(true);
      setStatus('processing');
      setStatusText('Generating script...');
      setSelectedTopicId(topicId);
      setActiveTopic(topicTitle);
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
          setStatusText('Your turn — tap to talk');
        } else if (data.turns && data.turns[0]?.role === 'user') {
          setStatus('idle');
          setStatusText('Your turn — tap to talk');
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

  /* ── Real-time mode: generate opening line ── */
  const startRealTime = useCallback(
    async (topicId, topicTitle) => {
      setLoading(true);
      setStatus('processing');
      setStatusText('Edge is thinking...');
      setSelectedTopicId(topicId);
      setActiveTopic(topicTitle);
      try {
        const data = await generateResponse(level, '', `I want to talk about: ${customTopic || topicTitle}`, model, thinking);
        setScript(null);
        setConversationLog([{ role: 'agent', text: data.text, words: data.words }]);
        setTopicSelected(true);
        setDrawerOpen(false);

        setStatusText('Edge is speaking...');
        const blob = await synthesizeSpeech(data.text);
        play(blob);
        setStatus('idle');
        setStatusText('Your turn — tap to talk');
      } catch {
        setStatus('idle');
        setStatusText('Error starting conversation. Try again.');
        setSelectedTopicId(null);
      }
      setLoading(false);
    },
    [level, customTopic, model, thinking, play],
  );

  const startConversation = useCallback(
    (topicId, topicTitle) => {
      if (convMode === 'real-time') {
        return startRealTime(topicId, topicTitle);
      }
      return startOneShot(topicId, topicTitle);
    },
    [convMode, startOneShot, startRealTime],
  );

  /* ── One-shot talk handler ── */
  const handleTalkOneShot = useCallback(async () => {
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
          { role: 'user', text: result.actual, expected: currentTurn.text, accuracy: result.accuracy },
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
            setStatusText('Your turn — tap to talk');
          } else {
            setCurrentTurnIndex(nextIdx);
            setStatus('idle');
            setStatusText('Your turn — tap to talk');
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

  /* ── Real-time talk handler ── */
  const handleTalkRealTime = useCallback(async () => {
    if (isRecording) {
      const blob = await stopRecording();
      if (!blob) return;

      setStatus('processing');
      setStatusText('Processing your speech...');

      try {
        const result = await compareAudio(blob, '');
        const userText = result.actual;
        setConversationLog((prev) => [...prev, { role: 'user', text: userText }]);

        setStatusText('Edge is thinking...');
        const history = [...conversationLog, { role: 'user', text: userText }]
          .map((t) => `${t.role === 'agent' ? 'Edge' : 'User'}: ${t.text}`)
          .join('\n');

        const resp = await generateResponse(level, history, userText, model, thinking);
        setConversationLog((prev) => [...prev, { role: 'agent', text: resp.text, words: resp.words }]);

        setStatusText('Edge is speaking...');
        const ttsBlob = await synthesizeSpeech(resp.text);
        play(ttsBlob);
        setStatus('idle');
        setStatusText('Your turn — tap to talk');
      } catch {
        setStatus('idle');
        setStatusText('Error processing. Try again.');
      }
    } else {
      await startRecording();
      setStatus('recording');
      setStatusText('Listening...');
    }
  }, [isRecording, stopRecording, startRecording, conversationLog, level, model, thinking, play]);

  const handleTalk = convMode === 'real-time' ? handleTalkRealTime : handleTalkOneShot;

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
    setActiveTopic('');
  }, []);

  const currentTurn = script?.turns?.[currentTurnIndex];
  const isAdvanced = level === 'advanced';
  const talkDisabled = convMode === 'one-shot'
    ? !topicSelected || loading || !currentTurn || currentTurn.role !== 'user'
    : !topicSelected || loading;

  return (
    <>
      {/* Background */}
      <div className="bg-decoration">
        <div className="bg-blob bg-blob-primary" style={{ top: '25%', left: '-10%', width: '38rem', height: '38rem' }} />
        <div className="bg-blob bg-blob-secondary" style={{ bottom: 0, right: 0, width: '50rem', height: '50rem' }} />
      </div>

      {/* Navbar */}
      <header className="header-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <button className="btn-icon" onClick={() => navigate('/')}>
            <span className="material-symbols-outlined">arrow_back_ios_new</span>
          </button>
          <div>
            <h1 className="navbar-title">{isAdvanced ? 'Advanced' : 'Intermediate'}</h1>
            <p className="navbar-subtitle">{isAdvanced ? 'Complex conversations on deep topics' : 'Everyday conversation practice'}</p>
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
        {/* ── Edge Hero with Topic Drawer ── */}
        <section className="edge-section" style={{ position: 'relative', overflow: 'hidden', flexShrink: 0 }}>
          <div className="edge-section-gradient" />
          <div style={{ position: 'relative', zIndex: 10, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ textAlign: 'center' }}>
              <p className="edge-label">{topicSelected ? activeTopic || 'Active Session' : 'Choose a Topic'}</p>
              <h1 className="edge-title" style={{ fontSize: 'clamp(1.5rem, 3vw, 2rem)' }}>Edge</h1>
            </div>
            <Spectrum active={isRecording || isPlaying} />
            <TalkButton isRecording={isRecording} onClick={handleTalk} disabled={talkDisabled} />
            <StatusBadge status={status} text={statusText} />
            {topicSelected && !drawerOpen && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
                <div className="mode-toggle">
                  <button className={`mode-toggle-btn${convMode === 'one-shot' ? ' active' : ''}`} onClick={() => setConvMode('one-shot')}>
                    <span className="material-symbols-outlined" style={{ fontSize: '0.875rem' }}>description</span>
                    Script
                  </button>
                  <button className={`mode-toggle-btn${convMode === 'real-time' ? ' active' : ''}`} onClick={() => setConvMode('real-time')}>
                    <span className="material-symbols-outlined" style={{ fontSize: '0.875rem' }}>bolt</span>
                    Live
                  </button>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button className="btn btn-ghost" style={{ fontSize: '0.75rem' }} onClick={() => setDrawerOpen(true)}>
                    <span className="material-symbols-outlined" style={{ fontSize: '0.875rem' }}>tune</span>
                    Change Topic
                  </button>
                  <button className="btn btn-ghost" style={{ fontSize: '0.75rem' }} onClick={resetConversation}>
                    <span className="material-symbols-outlined" style={{ fontSize: '0.875rem' }}>refresh</span>
                    Reset
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Topic Drawer Overlay */}
          <div className={`topic-drawer${drawerOpen ? ' topic-drawer-open' : ''}`}>
            <div className="topic-drawer-content">
              <h2 style={{ fontSize: '1.125rem', fontWeight: 800, marginBottom: '0.25rem' }}>Pick a Topic</h2>
              <p style={{ fontSize: '0.75rem', color: 'var(--on-surface-variant)', marginBottom: '0.75rem' }}>
                Enter your own or choose from suggestions
              </p>
              {/* Mode toggle inside drawer */}
              <div className="mode-toggle" style={{ marginBottom: '1rem' }}>
                <button className={`mode-toggle-btn${convMode === 'one-shot' ? ' active' : ''}`} onClick={() => setConvMode('one-shot')}>
                  <span className="material-symbols-outlined" style={{ fontSize: '0.875rem' }}>description</span>
                  Script
                </button>
                <button className={`mode-toggle-btn${convMode === 'real-time' ? ' active' : ''}`} onClick={() => setConvMode('real-time')}>
                  <span className="material-symbols-outlined" style={{ fontSize: '0.875rem' }}>bolt</span>
                  Live
                </button>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', width: '100%', maxWidth: '24rem' }}>
                <input
                  className="input-glass"
                  placeholder="e.g. Weekend plans..."
                  value={customTopic}
                  onChange={(e) => setCustomTopic(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && customTopic.trim() && !loading && startConversation('custom', customTopic)}
                  style={{ flex: 1 }}
                />
                <button className="btn btn-primary" disabled={!customTopic.trim() || loading} onClick={() => startConversation('custom', customTopic)}>
                  {loading ? '...' : 'Go'}
                </button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'center', maxWidth: '32rem', maxHeight: '10rem', overflowY: 'auto' }}>
                {topics.map((t) => (
                  <button
                    key={t.id}
                    className={`topic-card${selectedTopicId === t.id ? ' topic-card-active' : ''}`}
                    onClick={() => startConversation(t.id, t.title)}
                    disabled={loading}
                    style={{ padding: '0.5rem 0.875rem' }}
                  >
                    <p className="topic-card-title" style={{ fontSize: '0.8125rem' }}>{t.title}</p>
                  </button>
                ))}
              </div>
              {topicSelected && (
                <button className="btn btn-ghost" style={{ marginTop: '1rem' }} onClick={() => setDrawerOpen(false)}>Close</button>
              )}
            </div>
          </div>
        </section>

        {/* ── Content Grid ── */}
        <div className="conversation-grid" style={{ marginTop: '1rem', flex: 1, minHeight: 0 }}>
          {/* Conversation Log */}
          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', paddingBottom: '0.75rem', borderBottom: '1px solid var(--ghost-border)' }}>
              <h3 className="section-title" style={{ fontSize: '1rem' }}>Conversation</h3>
              <span className="material-symbols-outlined" style={{ color: 'var(--outline)', fontSize: '1.125rem' }}>history</span>
            </div>
            <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {conversationLog.length === 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', padding: '2rem 1rem', color: 'var(--outline)', textAlign: 'center', flex: 1 }}>
                  <span className="material-symbols-outlined" style={{ fontSize: '2rem', opacity: 0.3 }}>chat</span>
                  <p style={{ fontSize: '0.8125rem' }}>{topicSelected ? 'Conversation will appear here...' : 'Pick a topic to start'}</p>
                </div>
              ) : (
                conversationLog.map((turn, i) => (
                  <div key={i} className={`chat-bubble ${turn.role === 'agent' ? 'chat-bubble-agent' : 'chat-bubble-user'} fade-in`}>
                    <p className="chat-text">{turn.text}</p>
                    {turn.accuracy != null && (
                      <p className="chat-meta" style={{ marginTop: '0.25rem' }}>Accuracy: {turn.accuracy}%</p>
                    )}
                    {turn.role === 'agent' && (
                      <button className="btn btn-ghost" style={{ fontSize: '0.625rem', padding: '0.125rem 0.375rem', marginTop: '0.25rem' }} onClick={() => replaySlow(turn.text)}>
                        <span className="material-symbols-outlined" style={{ fontSize: '0.75rem' }}>slow_motion_video</span>
                        Slow
                      </button>
                    )}
                    <p className="chat-meta">{turn.role === 'agent' ? 'Edge' : 'You'}</p>
                  </div>
                ))
              )}
              <div ref={logEndRef} />
            </div>
          </div>

          {/* Script & Pronunciation (one-shot) / Edge's Words (real-time) */}
          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <h3 className="section-title" style={{ fontSize: '1rem', marginBottom: '0.75rem' }}>
              {convMode === 'one-shot' ? 'Script & Pronunciation' : "Edge's Words"}
            </h3>
            <div style={{ flex: 1, overflowY: 'auto' }}>
              {convMode === 'one-shot' ? (
                /* One-shot script display */
                !topicSelected ? (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', padding: '2rem 1rem', color: 'var(--outline)', textAlign: 'center', height: '100%', minHeight: '8rem' }}>
                    <span className="material-symbols-outlined" style={{ fontSize: '2rem', opacity: 0.3 }}>description</span>
                    <p style={{ fontSize: '0.8125rem' }}>Select a topic to see the script</p>
                  </div>
                ) : currentTurn && currentTurn.role === 'user' ? (
                  <>
                    <p className="section-label" style={{ marginBottom: '0.375rem' }}>Say this:</p>
                    <p style={{ fontSize: '1rem', fontWeight: 600, lineHeight: 1.8, color: 'var(--on-surface)' }}>&ldquo;{currentTurn.text}&rdquo;</p>
                    {currentTurn.words && currentTurn.words.length > 0 && (
                      <div style={{ marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid var(--ghost-border)' }}>
                        <p className="section-label" style={{ marginBottom: '0.5rem' }}>Pronunciation Guide</p>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                          {currentTurn.words.map((w, i) => (
                            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.375rem 0.625rem', background: 'var(--surface-container-lowest)', borderRadius: '0.5rem' }}>
                              <span style={{ fontWeight: 700, fontSize: '0.9375rem', minWidth: '4rem' }}>{w.word}</span>
                              {w.ipa && <span style={{ fontFamily: 'monospace', fontSize: '0.8125rem', color: 'var(--primary)' }}>/{w.ipa}/</span>}
                              <button className="btn-icon" style={{ marginLeft: 'auto', width: '1.75rem', height: '1.75rem' }} onClick={() => replaySlow(w.word)} title={`Hear "${w.word}"`}>
                                <span className="material-symbols-outlined" style={{ fontSize: '0.875rem' }}>volume_up</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {comparisonResult && (
                      <div style={{ marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid var(--ghost-border)' }}>
                        <p className="section-label" style={{ marginBottom: '0.5rem' }}>Your pronunciation ({comparisonResult.accuracy}%)</p>
                        <WordDisplay words={comparisonResult.comparison} />
                      </div>
                    )}
                  </>
                ) : status === 'success' ? (
                  <div style={{ textAlign: 'center', padding: '2rem 0' }}>
                    <span className="material-symbols-outlined" style={{ fontSize: '2.5rem', color: 'var(--success)', marginBottom: '0.75rem', display: 'block' }}>celebration</span>
                    <p style={{ fontSize: '1.125rem', fontWeight: 700, marginBottom: '0.25rem' }}>Conversation Complete!</p>
                    <p style={{ color: 'var(--on-surface-variant)', fontSize: '0.8125rem' }}>Great job! Pick a new topic.</p>
                  </div>
                ) : (
                  <p style={{ color: 'var(--outline)', fontSize: '0.8125rem' }}>Wait for Edge to finish speaking...</p>
                )
              ) : (
                /* Real-time: show last Edge response words */
                <>
                  {conversationLog.filter((t) => t.role === 'agent').length === 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', padding: '2rem 1rem', color: 'var(--outline)', textAlign: 'center', height: '100%', minHeight: '8rem' }}>
                      <span className="material-symbols-outlined" style={{ fontSize: '2rem', opacity: 0.3 }}>bolt</span>
                      <p style={{ fontSize: '0.8125rem' }}>Start a conversation — Edge responds dynamically</p>
                    </div>
                  ) : (
                    (() => {
                      const lastAgent = [...conversationLog].reverse().find((t) => t.role === 'agent');
                      return lastAgent ? (
                        <div>
                          <p style={{ fontSize: '0.9375rem', lineHeight: 1.8, color: 'var(--on-surface)', marginBottom: '0.75rem' }}>&ldquo;{lastAgent.text}&rdquo;</p>
                          {lastAgent.words && lastAgent.words.length > 0 && (
                            <div style={{ paddingTop: '0.75rem', borderTop: '1px solid var(--ghost-border)' }}>
                              <p className="section-label" style={{ marginBottom: '0.375rem' }}>Key Vocabulary</p>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.375rem 0.75rem' }}>
                                {lastAgent.words.map((w, i) => (
                                  <span key={i} style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: '0.125rem' }}>
                                    <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>{w.word}</span>
                                    {w.ipa && <span className="word-ipa" style={{ fontSize: '0.5625rem' }}>/{w.ipa}/</span>}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      ) : null;
                    })()
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
