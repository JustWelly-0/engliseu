export default function TalkButton({ isRecording, onClick, disabled }) {
  return (
    <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
      {!isRecording && !disabled && <div className="talk-btn-ping" />}
      <button
        className={`talk-btn ${isRecording ? 'talk-btn-recording' : 'talk-btn-idle'}`}
        onClick={onClick}
        disabled={disabled}
        aria-label={isRecording ? 'Stop recording' : 'Start recording'}
      >
        <span className="material-symbols-outlined" style={{ fontSize: '2rem', color: isRecording ? '#fff' : 'var(--on-primary-container)', fontVariationSettings: "'FILL' 1" }}>
          {isRecording ? 'stop' : 'mic'}
        </span>
      </button>
    </div>
  );
}
