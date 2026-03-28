import { useEffect, useState } from 'react';

const BARS = [0.9, 1.35, 1.65, 1.5, 1.2, 1.5, 0.95];

export default function LoadingScreen({ visible }) {
  const [gone, setGone] = useState(false);

  useEffect(() => {
    if (!visible) {
      const t = setTimeout(() => setGone(true), 750);
      return () => clearTimeout(t);
    }
  }, [visible]);

  if (gone) return null;

  return (
    <div className={`loading-screen${!visible ? ' loading-screen-out' : ''}`}>
      {/* Ambient blobs */}
      <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
        <div
          className="bg-blob bg-blob-primary"
          style={{
            top: '15%', left: '-8%',
            width: '42rem', height: '42rem',
            animation: 'splashGlow 4s ease-in-out infinite',
          }}
        />
        <div
          className="bg-blob bg-blob-secondary"
          style={{
            bottom: '5%', right: '-8%',
            width: '42rem', height: '42rem',
            animation: 'splashGlow 4s ease-in-out infinite 2s',
          }}
        />
      </div>

      {/* Centre content */}
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>

        {/* Logo */}
        <div style={{ animation: 'splashRise 0.9s cubic-bezier(0.25, 0.46, 0.45, 0.94) both', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <span style={{
            fontSize: 'clamp(3rem, 10vw, 5.5rem)',
            fontWeight: 900,
            letterSpacing: '-0.04em',
            lineHeight: 1,
            background: 'linear-gradient(135deg, var(--primary) 0%, var(--secondary) 60%, var(--tertiary) 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text',
            filter: 'drop-shadow(0 0 32px var(--glow-primary))',
          }}>
            Engliseu
          </span>
        </div>

        {/* Tagline */}
        <p style={{
          fontSize: '0.8125rem',
          color: 'var(--on-surface-variant)',
          letterSpacing: '0.18em',
          textTransform: 'uppercase',
          fontWeight: 500,
          animation: 'splashTag 0.8s 0.35s cubic-bezier(0.25, 0.46, 0.45, 0.94) both',
        }}>
          English Speaking Practice
        </p>

        {/* Animated spectrum bars */}
        <div style={{
          display: 'flex',
          gap: '0.3rem',
          alignItems: 'center',
          height: '2.75rem',
          marginTop: '1rem',
          animation: 'splashRise 0.8s 0.55s cubic-bezier(0.25, 0.46, 0.45, 0.94) both',
        }}>
          {BARS.map((speed, i) => (
            <div
              key={i}
              style={{
                width: '0.28rem',
                background: 'linear-gradient(to top, var(--primary-container), var(--primary))',
                borderRadius: '9999px',
                height: '100%',
                transformOrigin: 'center',
                animation: `splashBar ${speed}s ${i * 0.08}s ease-in-out infinite`,
              }}
            />
          ))}
        </div>

        {/* Loading dots */}
        <div style={{
          display: 'flex',
          gap: '0.4rem',
          marginTop: '0.5rem',
          animation: 'splashTag 2s 4s both',
        }}>
          {[0, 0.2, 0.4].map((delay, i) => (
            <div
              key={i}
              style={{
                width: '0.35rem',
                height: '0.35rem',
                borderRadius: '9999px',
                background: 'var(--outline)',
                animation: `splashDot 1.2s ${delay}s ease-in-out infinite`,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
