const SLOT_KEYS = [
  'morning_fasting',
  'after_breakfast',
  'after_lunch',
  'after_dinner',
];

const SLOT_LABELS = {
  morning_fasting: 'Morning (fasting)',
  after_breakfast: 'After breakfast',
  after_lunch: 'After lunch',
  after_dinner: 'After dinner',
};

function isValidSlot(slot) {
  return SLOT_KEYS.includes(slot);
}

function slotLabel(slot) {
  return SLOT_LABELS[slot] || slot;
}

module.exports = {
  SLOT_KEYS,
  SLOT_LABELS,
  isValidSlot,
  slotLabel,
};
