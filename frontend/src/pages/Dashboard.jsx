import { useCallback, useEffect, useState } from 'react';
import Navbar from '../components/Navbar';
import ReadingForm from '../components/ReadingForm';
import ReadingList from '../components/ReadingList';
import { api } from '../api';
import { todayISO } from '../constants';

export default function Dashboard() {
  const [date, setDate] = useState(todayISO());
  const [readings, setReadings] = useState([]);
  const [history, setHistory] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });
  const [historyPage, setHistoryPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(true);

  const loadReadings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.listReadings({ date });
      setReadings(data.readings);
    } catch (err) {
      setError(err.message || 'Could not load readings.');
    } finally {
      setLoading(false);
    }
  }, [date]);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const data = await api.listReadings({ page: historyPage, limit: 20 });
      setHistory(data.readings);
      setPagination(data.pagination || {
        page: historyPage,
        limit: 20,
        total: data.readings.length,
        totalPages: 1,
      });
    } catch (err) {
      setError(err.message || 'Could not load reading history.');
    } finally {
      setHistoryLoading(false);
    }
  }, [historyPage]);

  useEffect(() => {
    loadReadings();
  }, [loadReadings]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  async function refreshAll() {
    await Promise.all([loadReadings(), loadHistory()]);
  }

  async function handleCreate(payload) {
    await api.createReading(payload);
    setMessage('Reading saved.');
    setEditing(null);
    await refreshAll();
  }

  async function handleUpdate(payload) {
    await api.updateReading(editing.id, payload);
    setMessage('Reading updated.');
    setEditing(null);
    await refreshAll();
  }

  async function handleDelete(reading) {
    const confirmed = window.confirm(
      `Delete ${reading.slotLabel} reading (${reading.value} mg/dl)?`
    );
    if (!confirmed) return;

    try {
      await api.deleteReading(reading.id);
      setMessage('Reading deleted.');
      if (editing?.id === reading.id) setEditing(null);
      await refreshAll();
    } catch (err) {
      setError(err.message || 'Could not delete reading.');
    }
  }

  return (
    <div className="app-shell">
      <Navbar />

      <section className="panel">
        <h2>Your readings</h2>
        <p className="subtitle">
          Track up to 4 blood glucose readings each day across the morning and meal slots.
        </p>

        <div className="toolbar">
          <label>
            Selected date
            <input
              type="date"
              max={todayISO()}
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setEditing(null);
                setMessage('');
              }}
            />
          </label>
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        {message && <div className="alert alert-success">{message}</div>}

        <ReadingForm
          key={editing ? `edit-${editing.id}` : 'create'}
          initial={
            editing
              ? {
                  date: editing.date,
                  slot: editing.slot,
                  value: editing.value,
                }
              : { date, slot: 'morning_fasting', value: '' }
          }
          submitLabel={editing ? 'Update reading' : 'Add reading'}
          onSubmit={editing ? handleUpdate : handleCreate}
          onCancel={editing ? () => setEditing(null) : undefined}
        />
      </section>

      <section className="panel">
        <h2>Readings for {date}</h2>
        <p className="subtitle">{readings.length}/4 slots filled</p>
        {loading ? (
          <p className="muted">Loading…</p>
        ) : (
          <ReadingList
            readings={readings}
            onEdit={setEditing}
            onDelete={handleDelete}
          />
        )}
      </section>

      <section className="panel">
        <h2>All readings</h2>
        <p className="subtitle">
          Paginated history ({pagination.total} total)
        </p>
        {historyLoading ? (
          <p className="muted">Loading history…</p>
        ) : (
          <>
            <ReadingList
              readings={history}
              onEdit={(reading) => {
                setDate(reading.date);
                setEditing(reading);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onDelete={handleDelete}
            />
            <div className="pagination">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={historyPage <= 1}
                onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <span className="muted">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={historyPage >= pagination.totalPages}
                onClick={() =>
                  setHistoryPage((p) => Math.min(pagination.totalPages, p + 1))
                }
              >
                Next
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
