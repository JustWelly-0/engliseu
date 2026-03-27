import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import GlassCard from '../components/GlassCard';
import ThemeToggle from '../components/ThemeToggle';
import { getVoices, checkHealth } from '../services/api';

export default function Settings() {
  const navigate = useNavigate();
  const [model, setModel] = useState(() => localStorage.getItem('ebgliseu-model') || 'qwen3.5:0.8b');
  const [voice, setVoice] = useState(() => localStorage.getItem('ebgliseu-voice') || 'en-US-AriaNeural');
  const [voices, setVoices] = useState([]);
  const [health, setHealth] = useState(null);

  useEffect(() => {
    getVoices().then((d) => setVoices(d.voices || [])).catch(() => {});
    checkHealth().then(setHealth).catch(() => setHealth({ status: 'error', ollama: 'disconnected' }));
  }, []);

  useEffect(() => { localStorage.setItem('ebgliseu-model', model); }, [model]);
  useEffect(() => { localStorage.setItem('ebgliseu-voice', voice); }, [voice]);

  return (
    <>
      {/* Background */}
      <div className="bg-decoration">
        <div className="bg-blob bg-blob-primary" style={{ top: '20%', right: '10%', width: '20rem', height: '20rem' }} />
      </div>

      {/* Navbar */}
      <header className="header-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <button className="btn-icon" onClick={() => navigate('/')}>
            <span className="material-symbols-outlined">arrow_back_ios_new</span>
          </button>
          <div>
            <h1 className="navbar-title">Settings</h1>
            <p className="navbar-subtitle">Configure your learning experience</p>
          </div>
        </div>
        <div className="header-actions">
          <ThemeToggle />
        </div>
      </header>

      <main className="app-layout">

        <div className="settings-grid">
          {/* ── LEFT COLUMN ── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

            {/* System Status */}
            <GlassCard>
              <h3 className="section-title" style={{ marginBottom: '1rem' }}>
                <span className="material-symbols-outlined" style={{ fontSize: '1.25rem', verticalAlign: 'middle', marginRight: '0.5rem', color: 'var(--primary)' }}>monitor_heart</span>
                System Status
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div className="settings-status">
                  <span style={{ fontSize: '0.875rem' }}>Backend</span>
                  <span className={`settings-status-dot ${health?.status === 'ok' ? 'settings-status-ok' : 'settings-status-err'}`}>
                    {health ? (health.status === 'ok' ? '\u25CF Connected' : '\u25CF Disconnected') : '\u25CB Checking...'}
                  </span>
                </div>
                <div className="settings-status">
                  <span style={{ fontSize: '0.875rem' }}>Ollama</span>
                  <span className={`settings-status-dot ${health?.ollama === 'connected' ? 'settings-status-ok' : 'settings-status-err'}`}>
                    {health ? (health.ollama === 'connected' ? '\u25CF Connected' : '\u25CF Disconnected') : '\u25CB Checking...'}
                  </span>
                </div>
              </div>
            </GlassCard>

            {/* LLM Model */}
            <GlassCard>
              <h3 className="section-title" style={{ marginBottom: '0.5rem' }}>
                <span className="material-symbols-outlined" style={{ fontSize: '1.25rem', verticalAlign: 'middle', marginRight: '0.5rem', color: 'var(--primary)' }}>smart_toy</span>
                LLM Model
              </h3>
              <p style={{ fontSize: '0.8125rem', color: 'var(--on-surface-variant)', marginBottom: '1rem' }}>
                Smaller model is faster, larger model gives better corrections.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {[
                  { id: 'qwen3.5:0.8b', label: 'Qwen3.5 0.8B', sub: 'Fast \u2022 ~0.5 GB RAM', icon: 'speed' },
                  { id: 'qwen3.5:2b', label: 'Qwen3.5 2B', sub: 'Better quality \u2022 ~1.3 GB RAM', icon: 'auto_awesome' },
                ].map((m) => (
                  <button
                    key={m.id}
                    className={`btn ${model === m.id ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => setModel(m.id)}
                    style={{ justifyContent: 'flex-start', padding: '0.875rem 1rem', gap: '0.875rem', textAlign: 'left' }}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: '1.25rem', flexShrink: 0 }}>{m.icon}</span>
                    <div>
                      <p style={{ fontSize: '0.875rem', fontWeight: 600 }}>{m.label}</p>
                      <p style={{ fontSize: '0.75rem', opacity: 0.7, marginTop: '0.125rem' }}>{m.sub}</p>
                    </div>
                  </button>
                ))}
              </div>
            </GlassCard>
          </div>

          {/* ── RIGHT COLUMN ── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

            {/* Voice */}
            <GlassCard>
              <h3 className="section-title" style={{ marginBottom: '1rem' }}>
                <span className="material-symbols-outlined" style={{ fontSize: '1.25rem', verticalAlign: 'middle', marginRight: '0.5rem', color: 'var(--primary)' }}>record_voice_over</span>
                Edge's Voice
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {voices.map((v) => (
                  <label
                    key={v.id}
                    className={`settings-radio ${voice === v.id ? 'settings-radio-active' : ''}`}
                  >
                    <input
                      type="radio"
                      name="voice"
                      value={v.id}
                      checked={voice === v.id}
                      onChange={() => setVoice(v.id)}
                    />
                    <div>
                      <p style={{ fontSize: '0.875rem', fontWeight: 500 }}>{v.name}</p>
                      <p style={{ fontSize: '0.75rem', color: 'var(--outline)' }}>{v.gender}</p>
                    </div>
                  </label>
                ))}
              </div>
            </GlassCard>

            {/* Appearance */}
            <GlassCard>
              <h3 className="section-title" style={{ marginBottom: '0.75rem' }}>
                <span className="material-symbols-outlined" style={{ fontSize: '1.25rem', verticalAlign: 'middle', marginRight: '0.5rem', color: 'var(--primary)' }}>palette</span>
                Appearance
              </h3>
              <p style={{ fontSize: '0.8125rem', color: 'var(--on-surface-variant)', marginBottom: '1.25rem' }}>
                Toggle dark / light theme using the sun&nbsp;&amp;&nbsp;moon icon in the header.
              </p>
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <div
                  style={{
                    flex: 1,
                    padding: '1rem',
                    borderRadius: '0.75rem',
                    background: '#10131a',
                    border: '1px solid rgba(255,255,255,0.08)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.375rem',
                  }}
                >
                  <p style={{ fontSize: '0.75rem', fontWeight: 600, color: '#e2e8f0' }}>Dark</p>
                  <p style={{ fontSize: '0.625rem', color: 'rgba(255,255,255,0.4)' }}>Liquid Intelligence</p>
                </div>
                <div
                  style={{
                    flex: 1,
                    padding: '1rem',
                    borderRadius: '0.75rem',
                    background: '#f5f5f0',
                    border: '1px solid rgba(0,0,0,0.08)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.375rem',
                  }}
                >
                  <p style={{ fontSize: '0.75rem', fontWeight: 600, color: '#1a1a2e' }}>Light</p>
                  <p style={{ fontSize: '0.625rem', color: 'rgba(0,0,0,0.4)' }}>Clear Mode</p>
                </div>
              </div>
            </GlassCard>
          </div>
        </div>
      </main>
    </>
  );
}
