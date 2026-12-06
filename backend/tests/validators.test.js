const {
  parseReadingPayload,
  duplicateSlotMessage,
} = require('../src/validators/reading');

describe('parseReadingPayload', () => {
  const base = {
    date: '2026-10-15',
    slot: 'after_lunch',
    value: 120,
  };

  test('accepts a valid reading', () => {
    const result = parseReadingPayload(base);
    expect(result.ok).toBe(true);
    expect(result.data.value).toBe(120);
  });

  test('requires a glucose value', () => {
    const result = parseReadingPayload({ ...base, value: '' });
    expect(result.ok).toBe(false);
    expect(result.errors).toContain('Please enter a glucose value.');
  });

  test('rejects values outside 40–600', () => {
    expect(parseReadingPayload({ ...base, value: 39 }).errors).toContain(
      'Value must be between 40 and 600 mg/dl.'
    );
    expect(parseReadingPayload({ ...base, value: 601 }).errors).toContain(
      'Value must be between 40 and 600 mg/dl.'
    );
    expect(parseReadingPayload({ ...base, value: 120.5 }).errors).toContain(
      'Value must be between 40 and 600 mg/dl.'
    );
  });

  test('rejects future dates', () => {
    const future = new Date();
    future.setDate(future.getDate() + 2);
    const iso = future.toISOString().slice(0, 10);
    const result = parseReadingPayload({ ...base, date: iso });
    expect(result.errors).toContain('Date cannot be in the future.');
  });

  test('rejects invalid slots', () => {
    const result = parseReadingPayload({ ...base, slot: 'midnight' });
    expect(result.ok).toBe(false);
  });
});

describe('duplicateSlotMessage', () => {
  test('uses the human-readable slot label', () => {
    expect(duplicateSlotMessage('after_lunch')).toBe(
      'You already have an After lunch reading for this date.'
    );
  });
});
