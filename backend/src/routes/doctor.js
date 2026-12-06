const express = require('express');
const { query } = require('../db');
const { authRequired, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(authRequired, requireRole('doctor'));

router.get('/patients', async (req, res) => {
  try {
    const result = await query(
      `SELECT u.id, u.name, u.email, dp.assigned_at
       FROM doctor_patients dp
       JOIN users u ON u.id = dp.patient_id
       WHERE dp.doctor_id = $1
       ORDER BY u.name ASC`,
      [req.user.id]
    );

    return res.json({
      patients: result.rows.map((row) => ({
        id: row.id,
        name: row.name,
        email: row.email,
        assignedAt: row.assigned_at,
      })),
    });
  } catch (err) {
    console.error('List patients error:', err);
    return res.status(500).json({ error: 'Could not load patients.' });
  }
});

router.post('/patients', async (req, res) => {
  try {
    const email = String(req.body.email || '')
      .trim()
      .toLowerCase();

    if (!email) {
      return res.status(400).json({ error: 'Please enter the patient email.' });
    }

    const patient = await query(
      `SELECT id, name, email, role FROM users WHERE email = $1`,
      [email]
    );

    if (patient.rowCount === 0) {
      return res.status(404).json({ error: 'No user found with that email.' });
    }

    const row = patient.rows[0];
    if (row.role !== 'patient') {
      return res.status(400).json({ error: 'Only patient accounts can be assigned.' });
    }

    if (row.id === req.user.id) {
      return res.status(400).json({ error: 'You cannot assign yourself as a patient.' });
    }

    const existing = await query(
      `SELECT 1 FROM doctor_patients WHERE doctor_id = $1 AND patient_id = $2`,
      [req.user.id, row.id]
    );
    if (existing.rowCount > 0) {
      return res.status(409).json({ error: 'That patient is already assigned to you.' });
    }

    await query(
      `INSERT INTO doctor_patients (doctor_id, patient_id) VALUES ($1, $2)`,
      [req.user.id, row.id]
    );

    return res.status(201).json({
      patient: { id: row.id, name: row.name, email: row.email },
    });
  } catch (err) {
    console.error('Assign patient error:', err);
    return res.status(500).json({ error: 'Could not assign patient.' });
  }
});

router.delete('/patients/:patientId', async (req, res) => {
  try {
    const patientId = Number(req.params.patientId);
    if (!Number.isInteger(patientId)) {
      return res.status(400).json({ error: 'Invalid patient id.' });
    }

    const result = await query(
      `DELETE FROM doctor_patients
       WHERE doctor_id = $1 AND patient_id = $2
       RETURNING patient_id`,
      [req.user.id, patientId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Assignment not found.' });
    }

    return res.json({ message: 'Patient unassigned.' });
  } catch (err) {
    console.error('Unassign patient error:', err);
    return res.status(500).json({ error: 'Could not unassign patient.' });
  }
});

module.exports = router;
