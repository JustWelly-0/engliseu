import { useNavigate } from 'react-router-dom';
import ThemeToggle from '../components/ThemeToggle';

const levels = [
  {
    id: 'beginner',
    title: 'Beginner',
    number: '01',
    description: 'Build Your Foundation. Master words and sentences one by one.',
    icon: 'potted_plant',
    color: 'var(--primary)',
    cta: 'Start Learning',
  },
  {
    id: 'intermediate',
    title: 'Intermediate',
    number: '02',
    description: 'Start Conversing. Talk about daily life with Edge, our AI tutor.',
    icon: 'chat_bubble',
    color: 'var(--secondary)',
    cta: 'Continue Growth',
    badge: 'Recommended',
  },
  {
    id: 'advanced',
    title: 'Advanced',
    number: '03',
    description: 'Master the Language. Deep dives into complex topics and literature.',
    icon: 'bolt',
    color: 'var(--tertiary)',
    cta: 'Refine Mastery',
  },
  {
    id: 'listening',
    title: 'Listening',
    number: '04',
    description: 'Train Your Ear. Listen to Edge speak and test your comprehension.',
    icon: 'headphones',
    color: 'var(--listening-accent)',
    cta: 'Start Listening',
  },
];

export default function Home() {
  const navigate = useNavigate();

  return (
    <>
      {/* Decorative background */}
      <div className="bg-decoration">
        <div className="bg-blob bg-blob-primary" style={{ top: '25%', left: '25%', width: '24rem', height: '24rem' }} />
        <div className="bg-blob bg-blob-secondary" style={{ bottom: '25%', right: '25%', width: '24rem', height: '24rem' }} />
      </div>

      {/* Header */}
      <header className="header-bar">
        <span className="header-logo">Ebgliseu</span>
        <nav className="header-actions">
          <button className="btn-icon" onClick={() => navigate('/settings')}>
            <span className="material-symbols-outlined">settings</span>
          </button>
          <ThemeToggle />
        </nav>
      </header>

      {/* Main */}
      <main style={{ padding: '7rem 1.5rem 4rem', maxWidth: '80rem', margin: '0 auto', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="glass-card-hero" style={{ width: '100%' }}>
          {/* Header section */}
          <div style={{ textAlign: 'center', marginBottom: '3rem', position: 'relative', zIndex: 10 }}>
            <div className="badge" style={{ marginBottom: '1.5rem' }}>Welcome</div>
            <h1 style={{ fontSize: 'clamp(2rem, 5vw, 3.5rem)', fontWeight: 700, letterSpacing: '-0.03em', marginBottom: '1rem' }}>
              Choose Your <em style={{ color: 'var(--primary)', fontStyle: 'italic' }}>English Journey</em>
            </h1>
            <p style={{ color: 'var(--on-surface-variant)', maxWidth: '36rem', margin: '0 auto', fontSize: '1.125rem', lineHeight: 1.6 }}>
              Personalized paths designed to take your communication skills from foundation to professional mastery.
            </p>
          </div>

          {/* Level cards grid */}
          <div className="level-grid" style={{ position: 'relative', zIndex: 10 }}>
            {levels.map((level) => (
              <button
                key={level.id}
                className="level-card slide-up"
                onClick={() => navigate('/' + level.id)}
                style={{ '--level-color': level.color }}
              >
                {level.badge && (
                  <div className="level-card-badge" style={{ background: 'var(--secondary)', color: 'var(--on-secondary)' }}>
                    {level.badge}
                  </div>
                )}
                <div className="level-card-icon" style={{ color: level.color }}>
                  <span className="material-symbols-outlined" style={{ fontSize: '1.75rem' }}>{level.icon}</span>
                </div>
                <span className="level-card-number" style={{ color: level.color }}>Level {level.number}</span>
                <h3 className="level-card-title">{level.title}</h3>
                <p className="level-card-desc">{level.description}</p>
                <div className="level-card-cta" style={{ color: level.color }}>
                  <span>{level.cta}</span>
                  <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>arrow_forward</span>
                </div>
              </button>
            ))}
          </div>

          {/* Footer AI section */}
          <div style={{
            marginTop: '3rem',
            paddingTop: '2.5rem',
            borderTop: '1px solid var(--ghost-border)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1.5rem',
            position: 'relative',
            zIndex: 10,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div style={{
                width: '3rem',
                height: '3rem',
                borderRadius: '9999px',
                background: 'var(--primary-container)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                position: 'relative',
              }}>
                <span className="material-symbols-outlined" style={{ color: 'var(--on-primary-container)', fontSize: '1.25rem' }}>auto_awesome</span>
                <div style={{
                  position: 'absolute',
                  inset: 0,
                  border: '2px solid var(--primary)',
                  borderRadius: '9999px',
                  opacity: 0.4,
                  animation: 'pulse-dot 2s ease-in-out infinite',
                }} />
              </div>
              <div>
                <p style={{ fontSize: '0.875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Powered by Edge AI
                </p>
                <p style={{ fontSize: '0.875rem', color: 'var(--on-surface-variant)' }}>
                  Your personal English tutor, always ready.
                </p>
              </div>
            </div>
            <button className="btn btn-primary" onClick={() => navigate('/settings')}>
              <span className="material-symbols-outlined" style={{ fontSize: '1.125rem' }}>tune</span>
              Configure
            </button>
          </div>
        </div>
      </main>
    </>
  );
}
