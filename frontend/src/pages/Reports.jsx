import { useEffect, useState } from 'react';
import Navbar from '../components/Navbar';
import MonthChart from '../components/MonthChart';
import { api } from '../api';
import { todayISO } from '../constants';

const REPORT_TYPES = [
  { value: 'daily', label: 'Daily' },
  { value: 'month-to-date', label: 'Month-to-date' },
  { value: 'monthly', label: 'Monthly' },
];

function Stat({ label, value, suffix = '' }) {
  return (
    <div className="stat-card">
      <span>{label}</span>
      <strong>
        {value === null || value === undefined ? '—' : `${value}${suffix}`}
      </strong>
    </div>
  );
}

export default function Reports({ patientId = null, embed = false }) {
  const [type, setType] = useState('daily');
  const [date, setDate] = useState(todayISO());
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await api.getReport(type, date, patientId);
        if (!cancelled) setReport(data);
      } catch (err) {
        if (!cancelled) {
          setReport(null);
          setError(err.message || 'Could not load report.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [type, date, patientId]);

  const body = (
    <section className="panel">
      {!embed && (
        <>
          <h2>Reports</h2>
          <p className="subtitle">
            Highest, lowest and average glucose for the selected period.
          </p>
        </>
      )}
      {embed && <h3 className="panel-subheading">Patient report</h3>}

      <div className="tabs">
        {REPORT_TYPES.map((item) => (
          <button
            key={item.value}
            type="button"
            className={`tab${type === item.value ? ' active' : ''}`}
            onClick={() => setType(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="toolbar">
        <label>
          Selected date
          <input
            type="date"
            max={todayISO()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading && <p className="muted">Loading report…</p>}

      {!loading && report && report.count === 0 && (
        <div className="empty-state">
          <h3>No readings in this period</h3>
          <p>
            Nothing logged for {report.range.label}. Add a few readings and
            check back.
          </p>
        </div>
      )}

      {!loading && report && report.count > 0 && (
        <>
          <p className="muted" style={{ marginBottom: '1rem' }}>
            Range:{' '}
            <strong style={{ color: 'var(--lavender)' }}>{report.range.label}</strong>
            {report.cached ? ' · served from cache' : ''}
          </p>
          <div className="stats-grid">
            <Stat label="Highest" value={report.highest} suffix=" mg/dl" />
            <Stat label="Lowest" value={report.lowest} suffix=" mg/dl" />
            <Stat label="Average" value={report.average} suffix=" mg/dl" />
            <Stat label="Readings" value={report.count} />
          </div>

          {type !== 'daily' && Array.isArray(report.chart) && (
            <MonthChart data={report.chart} />
          )}

          {type === 'daily' && Array.isArray(report.readings) && (
            <div className="reading-list">
              {report.readings.map((reading) => (
                <article key={reading.id} className="reading-item">
                  <div className="reading-meta">
                    <div>{reading.slotLabel}</div>
                    <strong>{reading.value} mg/dl</strong>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );

  if (embed) {
    return body;
  }

  return (
    <div className="app-shell">
      <Navbar />
      {body}
    </div>
  );
}
