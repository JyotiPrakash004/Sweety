import React, { useEffect, useState } from 'react';
import { SLOTS, todayISO } from '../constants';

const emptyForm = {
  date: todayISO(),
  slot: 'morning_fasting',
  value: '',
};

export default function ReadingForm({
  initial,
  onSubmit,
  onCancel,
  submitLabel = 'Save reading',
}) {
  const [form, setForm] = useState(initial || emptyForm);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(initial || { ...emptyForm, date: todayISO() });
    setError('');
  }, [initial]);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onSubmit({
        date: form.date,
        slot: form.slot,
        value: form.value === '' ? '' : Number(form.value),
      });
      if (!initial) {
        setForm({ ...emptyForm, date: form.date });
      }
    } catch (err) {
      setError(err.message || 'Could not save reading.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="form-grid" onSubmit={handleSubmit}>
      {error && <div className="alert alert-error">{error}</div>}
      <div className="form-row three">
        <label>
          Date
          <input
            type="date"
            max={todayISO()}
            value={form.date}
            onChange={(e) => updateField('date', e.target.value)}
            required
          />
        </label>
        <label>
          Time slot
          <select
            value={form.slot}
            onChange={(e) => updateField('slot', e.target.value)}
          >
            {SLOTS.map((slot) => (
              <option key={slot.value} value={slot.value}>
                {slot.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Value (mg/dl)
          <input
            type="number"
            inputMode="numeric"
            min="40"
            max="600"
            step="1"
            placeholder="e.g. 110"
            value={form.value}
            onChange={(e) => updateField('value', e.target.value)}
          />
        </label>
      </div>
      <div className="nav-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving…' : submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
