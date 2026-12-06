import { useCallback, useEffect, useState } from 'react';
import Navbar from '../components/Navbar';
import Reports from './Reports';
import { api } from '../api';

export default function Doctor() {
  const [patients, setPatients] = useState([]);
  const [email, setEmail] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);

  const loadPatients = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.listPatients();
      setPatients(data.patients);
      setSelectedId((current) => {
        if (current && data.patients.some((p) => p.id === current)) {
          return current;
        }
        return data.patients[0]?.id ?? null;
      });
    } catch (err) {
      setError(err.message || 'Could not load patients.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  async function handleAssign(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    try {
      const data = await api.assignPatient(email);
      setMessage(`Assigned ${data.patient.name}.`);
      setEmail('');
      await loadPatients();
      setSelectedId(data.patient.id);
    } catch (err) {
      setError(err.message || 'Could not assign patient.');
    }
  }

  async function handleUnassign(patient) {
    const confirmed = window.confirm(`Remove ${patient.name} from your list?`);
    if (!confirmed) return;
    try {
      await api.unassignPatient(patient.id);
      setMessage(`Unassigned ${patient.name}.`);
      await loadPatients();
    } catch (err) {
      setError(err.message || 'Could not unassign patient.');
    }
  }

  const selected = patients.find((p) => p.id === selectedId) || null;

  return (
    <div className="app-shell">
      <Navbar />

      <section className="panel">
        <h2>Doctor desk</h2>
        <p className="subtitle">
          Assign patients by email, then review their glucose reports.
        </p>

        {error && <div className="alert alert-error">{error}</div>}
        {message && <div className="alert alert-success">{message}</div>}

        <form className="form-grid" onSubmit={handleAssign}>
          <div className="form-row two">
            <label>
              Patient email
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="patient@example.com"
                required
              />
            </label>
            <div className="align-end">
              <button type="submit" className="btn btn-primary">
                Assign patient
              </button>
            </div>
          </div>
        </form>
      </section>

      <section className="panel">
        <h2>Assigned patients</h2>
        {loading ? (
          <p className="muted">Loading…</p>
        ) : patients.length === 0 ? (
          <div className="empty-state">
            <h3>No patients yet</h3>
            <p>Assign a registered patient account by email to get started.</p>
          </div>
        ) : (
          <div className="patient-list">
            {patients.map((patient) => (
              <article
                key={patient.id}
                className={`patient-item${selectedId === patient.id ? ' selected' : ''}`}
              >
                <button
                  type="button"
                  className="patient-select"
                  onClick={() => setSelectedId(patient.id)}
                >
                  <strong>{patient.name}</strong>
                  <span className="muted">{patient.email}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => handleUnassign(patient)}
                >
                  Remove
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      {selected && (
        <Reports
          key={selected.id}
          patientId={selected.id}
          embed
        />
      )}
    </div>
  );
}
