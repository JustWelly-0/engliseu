export default function WordDisplay({ words }) {
  if (!words || words.length === 0) return null;

  return (
    <div className="word-display">
      {words.map((w, i) => {
        let stateClass = 'word-pending';
        if (w.match === true) stateClass = 'word-correct';
        else if (w.match === false) stateClass = 'word-incorrect';
        else if (w.active) stateClass = 'word-active';

        return (
          <div key={i} className="word-item fade-in" style={{ animationDelay: `${i * 0.05}s` }}>
            <span className={`word-text ${stateClass}`}>{w.word}</span>
            {w.ipa && <span className="word-ipa">{w.ipa}</span>}
          </div>
        );
      })}
    </div>
  );
}
