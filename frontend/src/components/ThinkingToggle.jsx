/**
 * ThinkingToggle — switches the LLM between fast (/no_think) and
 * deep-reasoning (/think) mode. Controlled component: parent owns state.
 */
export default function ThinkingToggle({ thinking, onToggle }) {
  return (
    <button
      className={`btn ${thinking ? 'btn-primary' : 'btn-secondary'}`}
      onClick={onToggle}
      title={
        thinking
          ? 'Thinking ON — deeper reasoning, slower response'
          : 'Thinking OFF — fast response (default)'
      }
      style={{ padding: '0.5rem 0.875rem', fontSize: '0.8125rem' }}
    >
      <span className="material-symbols-outlined" style={{ fontSize: '1rem' }}>
        {thinking ? 'psychology' : 'bolt'}
      </span>
      {thinking ? 'Thinking' : 'Fast'}
    </button>
  );
}
