const express = require('express');
const { query } = require('../db');
const { authRequired } = require('../middleware/auth');
const { slotLabel } = require('../utils/slots');
const { todayLocalISODate } = require('../validators/reading');
const {
  formatRangeLabel,
  resolveReportRange,
  summarize,
  buildChartSeries,
} = require('../utils/reports');
const {
  cacheGet,
  cacheSet,
  reportCacheKey,
} = require('../redis');

const router = express.Router();

router.use(authRequired);

async function assertCanViewPatient(viewer, patientId) {
  if (viewer.id === patientId) {
    return { ok: true };
  }

  if (viewer.role !== 'doctor') {
    return { ok: false, status: 403, error: 'You can only view your own reports.' };
  }

  const link = await query(
    `SELECT 1 FROM doctor_patients
     WHERE doctor_id = $1 AND patient_id = $2`,
    [viewer.id, patientId]
  );

  if (link.rowCount === 0) {
    return {
      ok: false,
      status: 403,
      error: 'That patient is not assigned to you.',
    };
  }

  return { ok: true };
}

async function buildReport({ userId, type, date }) {
  const range = resolveReportRange(type, date);
  if (!range) {
    return null;
  }

  const result = await query(
    `SELECT * FROM readings
     WHERE user_id = $1
       AND reading_date >= $2
       AND reading_date <= $3
     ORDER BY reading_date ASC,
       CASE slot
         WHEN 'morning_fasting' THEN 1
         WHEN 'after_breakfast' THEN 2
         WHEN 'after_lunch' THEN 3
         WHEN 'after_dinner' THEN 4
       END`,
    [userId, range.start, range.end]
  );

  const readings = result.rows.map((row) => ({
    id: row.id,
    date: row.reading_date.toISOString().slice(0, 10),
    slot: row.slot,
    slotLabel: slotLabel(row.slot),
    value: row.value,
  }));

  const stats = summarize(readings);

  return {
    type,
    selectedDate: date,
    range: {
      start: range.start,
      end: range.end,
      label: formatRangeLabel(range.start, range.end),
    },
    ...stats,
    chart: type === 'daily' ? undefined : buildChartSeries(readings),
    readings: type === 'daily' ? readings : undefined,
  };
}

router.get('/', async (req, res) => {
  try {
    const { type, date, patientId } = req.query;
    const allowed = ['daily', 'month-to-date', 'monthly'];

    if (!type || !allowed.includes(type)) {
      return res.status(400).json({
        error: 'Report type must be daily, month-to-date, or monthly.',
      });
    }

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ error: 'Please provide a valid date (YYYY-MM-DD).' });
    }

    if (date > todayLocalISODate()) {
      return res.status(400).json({ error: 'Date cannot be in the future.' });
    }

    let targetUserId = req.user.id;
    if (patientId !== undefined && patientId !== null && patientId !== '') {
      const parsedPatientId = Number(patientId);
      if (!Number.isInteger(parsedPatientId)) {
        return res.status(400).json({ error: 'Invalid patient id.' });
      }
      const access = await assertCanViewPatient(req.user, parsedPatientId);
      if (!access.ok) {
        return res.status(access.status).json({ error: access.error });
      }
      targetUserId = parsedPatientId;
    }

    const cacheKey = reportCacheKey(targetUserId, type, date);
    const cached = await cacheGet(cacheKey);
    if (cached) {
      return res.json({ ...cached, cached: true });
    }

    const report = await buildReport({ userId: targetUserId, type, date });
    if (!report) {
      return res.status(400).json({ error: 'Invalid report type.' });
    }

    await cacheSet(cacheKey, report, 300);

    return res.json({ ...report, cached: false });
  } catch (err) {
    console.error('Report error:', err);
    return res.status(500).json({ error: 'Could not generate report.' });
  }
});

module.exports = router;
