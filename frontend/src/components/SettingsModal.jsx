import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

export default function SettingsModal({ open, onClose }) {
  const navigate = useNavigate();
  const backdropRef = useRef(null);
  const [model, setModel] = useState(() => localStorage.getItem('engliseu-model') || 'qwen3.5:0.8b');
  const [voice, setVoice] = useState(() => localStorage.getItem('engliseu-voice') || 'en-US-AriaNeural');

  useEffect(() => { localStorage.setItem('engliseu-model', model); }, [model]);
  useEffect(() => { localStorage.setItem('engliseu-voice', voice); }, [voice]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="settings-modal-backdrop"
      ref={backdropRef}
      onClick={(e) => { if (e.target === backdropRef.current) onClose(); }}
    >
      <div className="settings-modal fade-in">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.125rem', fontWeight: 800 }}>Quick Settings</h2>
          <button className="btn-icon" onClick={onClose} style={{ width: '2.25rem', height: '2.25rem' }}>
            <span className="material-symbols-outlined" style={{ fontSize: '1.25rem' }}>close</span>
          </button>
        </div>

        {/* Model */}
        <div style={{ marginBottom: '1.25rem' }}>
          <p className="section-label" style={{ marginBottom: '0.5rem' }}>LLM Model</p>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            {[
              { id: 'qwen3.5:0.8b', label: '0.8B Fast' },
              { id: 'qwen3.5:2b', label: '2B Quality' },
            ].map((m) => (
              <button
                key={m.id}
                className={`btn ${model === m.id ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setModel(m.id)}
                style={{ flex: 1, fontSize: '0.8125rem', padding: '0.625rem' }}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Voice */}
        <div style={{ marginBottom: '1.5rem' }}>
          <p className="section-label" style={{ marginBottom: '0.5rem' }}>Voice</p>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            {[
              { id: 'en-US-AriaNeural', label: 'Aria (US)' },
              { id: 'en-US-GuyNeural', label: 'Guy (US)' },
              { id: 'en-GB-SoniaNeural', label: 'Sonia (UK)' },
            ].map((v) => (
              <button
                key={v.id}
                className={`btn ${voice === v.id ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setVoice(v.id)}
                style={{ flex: 1, fontSize: '0.75rem', padding: '0.5rem' }}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        <button
          className="btn btn-secondary"
          style={{ width: '100%' }}
          onClick={() => { onClose(); navigate('/settings'); }}
        >
          <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>tune</span>
          Full Settings
        </button>
      </div>
    </div>
  );
}
