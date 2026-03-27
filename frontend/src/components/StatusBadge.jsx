export default function StatusBadge({ status, text }) {
  const statusClass = {
    idle: 'status-badge-idle',
    recording: 'status-badge-recording',
    processing: 'status-badge-processing',
    success: 'status-badge-success',
  }[status] || 'status-badge-idle';

  const dot = {
    idle: '●',
    recording: '◉',
    processing: '◌',
    success: '✓',
  }[status] || '●';

  return (
    <span className={`status-badge ${statusClass}`}>
      {dot} {text}
    </span>
  );
}
