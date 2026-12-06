const { isValidSlot, slotLabel } = require('../utils/slots');

function todayLocalISODate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseReadingPayload(body) {
  const errors = [];
  const { date, slot, value } = body;

  if (!date || typeof date !== 'string') {
    errors.push('Please provide a date.');
  } else if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    errors.push('Date must be in YYYY-MM-DD format.');
  } else if (date > todayLocalISODate()) {
    errors.push('Date cannot be in the future.');
  }

  if (!slot || !isValidSlot(slot)) {
    errors.push(
      'Please choose a valid time slot: Morning (fasting), After breakfast, After lunch, or After dinner.'
    );
  }

  if (value === undefined || value === null || value === '') {
    errors.push('Please enter a glucose value.');
  } else {
    const numeric = Number(value);
    if (!Number.isInteger(numeric) || numeric < 40 || numeric > 600) {
      errors.push('Value must be between 40 and 600 mg/dl.');
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    data: {
      date,
      slot,
      value: Number(value),
    },
  };
}

function duplicateSlotMessage(slot) {
  const label = slotLabel(slot);
  const article = /^[aeiou]/i.test(label) ? 'an' : 'a';
  return `You already have ${article} ${label} reading for this date.`;
}

module.exports = {
  parseReadingPayload,
  duplicateSlotMessage,
  todayLocalISODate,
};
