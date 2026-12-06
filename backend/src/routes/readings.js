const express = require('express');
const { query } = require('../db');
const { authRequired } = require('../middleware/auth');
const { invalidateReportCache } = require('../redis');
const {
  parseReadingPayload,
  duplicateSlotMessage,
} = require('../validators/reading');
const { slotLabel } = require('../utils/slots');

const router = express.Router();

const SLOT_ORDER = `CASE slot
  WHEN 'morning_fasting' THEN 1
  WHEN 'after_breakfast' THEN 2
  WHEN 'after_lunch' THEN 3
  WHEN 'after_dinner' THEN 4
END`;

function mapReading(row) {
  return {
    id: row.id,
    date: row.reading_date.toISOString().slice(0, 10),
    slot: row.slot,
    slotLabel: slotLabel(row.slot),
    value: row.value,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function parsePagination(queryParams) {
  const page = Math.max(1, Number.parseInt(queryParams.page, 10) || 1);
  let limit = Number.parseInt(queryParams.limit, 10) || 20;
  if (!Number.isFinite(limit) || limit < 1) limit = 20;
  limit = Math.min(limit, 100);
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

router.use(authRequired);

router.get('/', async (req, res) => {
  try {
    const { date } = req.query;
    const { page, limit, offset } = parsePagination(req.query);

    if (date) {
      const result = await query(
        `SELECT * FROM readings
         WHERE user_id = $1 AND reading_date = $2
         ORDER BY ${SLOT_ORDER}`,
        [req.user.id, date]
      );

      return res.json({
        readings: result.rows.map(mapReading),
        pagination: {
          page: 1,
          limit: result.rowCount,
          total: result.rowCount,
          totalPages: 1,
        },
      });
    }

    const countResult = await query(
      'SELECT COUNT(*)::int AS total FROM readings WHERE user_id = $1',
      [req.user.id]
    );
    const total = countResult.rows[0].total;
    const totalPages = Math.max(1, Math.ceil(total / limit) || 1);

    const result = await query(
      `SELECT * FROM readings
       WHERE user_id = $1
       ORDER BY reading_date DESC, ${SLOT_ORDER}
       LIMIT $2 OFFSET $3`,
      [req.user.id, limit, offset]
    );

    return res.json({
      readings: result.rows.map(mapReading),
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    });
  } catch (err) {
    console.error('List readings error:', err);
    return res.status(500).json({ error: 'Could not load readings.' });
  }
});

router.post('/', async (req, res) => {
  try {
    const parsed = parseReadingPayload(req.body);
    if (!parsed.ok) {
      return res.status(400).json({ error: parsed.errors[0], errors: parsed.errors });
    }

    const { date, slot, value } = parsed.data;

    const countResult = await query(
      'SELECT COUNT(*)::int AS count FROM readings WHERE user_id = $1 AND reading_date = $2',
      [req.user.id, date]
    );
    if (countResult.rows[0].count >= 4) {
      return res.status(400).json({ error: 'You can add only 4 readings per day.' });
    }

    const existingSlot = await query(
      `SELECT id FROM readings
       WHERE user_id = $1 AND reading_date = $2 AND slot = $3`,
      [req.user.id, date, slot]
    );
    if (existingSlot.rowCount > 0) {
      return res.status(400).json({ error: duplicateSlotMessage(slot) });
    }

    const result = await query(
      `INSERT INTO readings (user_id, reading_date, slot, value)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [req.user.id, date, slot, value]
    );

    await invalidateReportCache(req.user.id);

    return res.status(201).json({ reading: mapReading(result.rows[0]) });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(400).json({
        error: duplicateSlotMessage(req.body.slot),
      });
    }
    console.error('Create reading error:', err);
    return res.status(500).json({ error: 'Could not save reading.' });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid reading id.' });
    }

    const existing = await query(
      'SELECT * FROM readings WHERE id = $1 AND user_id = $2',
      [id, req.user.id]
    );
    if (existing.rowCount === 0) {
      return res.status(404).json({ error: 'Reading not found.' });
    }

    const parsed = parseReadingPayload(req.body);
    if (!parsed.ok) {
      return res.status(400).json({ error: parsed.errors[0], errors: parsed.errors });
    }

    const { date, slot, value } = parsed.data;
    const current = existing.rows[0];
    const currentDate = current.reading_date.toISOString().slice(0, 10);

    if (date !== currentDate || slot !== current.slot) {
      const conflict = await query(
        `SELECT id FROM readings
         WHERE user_id = $1 AND reading_date = $2 AND slot = $3 AND id <> $4`,
        [req.user.id, date, slot, id]
      );
      if (conflict.rowCount > 0) {
        return res.status(400).json({ error: duplicateSlotMessage(slot) });
      }

      if (date !== currentDate) {
        const countResult = await query(
          `SELECT COUNT(*)::int AS count FROM readings
           WHERE user_id = $1 AND reading_date = $2 AND id <> $3`,
          [req.user.id, date, id]
        );
        if (countResult.rows[0].count >= 4) {
          return res.status(400).json({ error: 'You can add only 4 readings per day.' });
        }
      }
    }

    const result = await query(
      `UPDATE readings
       SET reading_date = $1, slot = $2, value = $3, updated_at = NOW()
       WHERE id = $4 AND user_id = $5
       RETURNING *`,
      [date, slot, value, id, req.user.id]
    );

    await invalidateReportCache(req.user.id);

    return res.json({ reading: mapReading(result.rows[0]) });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(400).json({
        error: duplicateSlotMessage(req.body.slot),
      });
    }
    console.error('Update reading error:', err);
    return res.status(500).json({ error: 'Could not update reading.' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid reading id.' });
    }

    const result = await query(
      'DELETE FROM readings WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, req.user.id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Reading not found.' });
    }

    await invalidateReportCache(req.user.id);

    return res.json({ message: 'Reading deleted.' });
  } catch (err) {
    console.error('Delete reading error:', err);
    return res.status(500).json({ error: 'Could not delete reading.' });
  }
});

module.exports = router;
