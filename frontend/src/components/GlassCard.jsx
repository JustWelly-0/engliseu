export default function GlassCard({ children, className = '', style = {}, onClick, hero = false }) {
  return (
    <div
      className={`${hero ? 'glass-card-hero' : 'glass-card'} ${onClick ? 'glass-card-interactive' : ''} ${className}`}
      style={style}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
    >
      {children}
    </div>
  );
}
