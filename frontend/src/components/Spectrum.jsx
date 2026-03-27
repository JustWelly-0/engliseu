export default function Spectrum({ active = false, barCount = 7 }) {
  return (
    <div className="spectrum">
      {Array.from({ length: barCount }).map((_, i) => (
        <div
          key={i}
          className={`spectrum-bar ${active ? 'active' : ''}`}
          style={{
            height: active ? undefined : '8px',
            animationDelay: `${i * 0.08}s`,
          }}
        />
      ))}
    </div>
  );
}
