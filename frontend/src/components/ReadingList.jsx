export default function ReadingList({ readings, onEdit, onDelete }) {
  if (!readings.length) {
    return (
      <div className="empty-state">
        <h3>No readings yet</h3>
        <p>Add up to 4 readings for this day to see them here.</p>
      </div>
    );
  }

  return (
    <div className="reading-list">
      {readings.map((reading) => (
        <article key={reading.id} className="reading-item">
          <div className="reading-meta">
            <div>{reading.slotLabel}</div>
            <strong>{reading.value} mg/dl</strong>
            <span className="muted">{reading.date}</span>
          </div>
          <div className="reading-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onEdit(reading)}
            >
              Edit
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => onDelete(reading)}
            >
              Delete
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}
