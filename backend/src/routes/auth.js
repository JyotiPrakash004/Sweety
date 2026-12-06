const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query } = require('../db');
const { authRequired } = require('../middleware/auth');

const router = express.Router();
const SALT_ROUNDS = 10;
const ALLOWED_ROLES = new Set(['patient', 'doctor']);

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role || 'patient',
  };
}

function createToken(user) {
  return jwt.sign(
    {
      email: user.email,
      name: user.name,
      role: user.role || 'patient',
    },
    process.env.JWT_SECRET,
    {
      subject: String(user.id),
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    }
  );
}

router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'Please enter your name.' });
    }
    if (!email || !String(email).trim()) {
      return res.status(400).json({ error: 'Please enter your email.' });
    }
    if (!password || String(password).length < 6) {
      return res
        .status(400)
        .json({ error: 'Password must be at least 6 characters.' });
    }

    const normalizedRole = role ? String(role).trim().toLowerCase() : 'patient';
    if (!ALLOWED_ROLES.has(normalizedRole)) {
      return res.status(400).json({ error: 'Role must be patient or doctor.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await query('SELECT id FROM users WHERE email = $1', [
      normalizedEmail,
    ]);
    if (existing.rowCount > 0) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(String(password), SALT_ROUNDS);
    const result = await query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role`,
      [String(name).trim(), normalizedEmail, passwordHash, normalizedRole]
    );

    const user = result.rows[0];
    const token = createToken(user);
    return res.status(201).json({
      token,
      user: publicUser(user),
    });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Could not create account.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Please enter email and password.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const result = await query(
      'SELECT id, name, email, password_hash, role FROM users WHERE email = $1',
      [normalizedEmail]
    );

    if (result.rowCount === 0) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = result.rows[0];
    const match = await bcrypt.compare(String(password), user.password_hash);
    if (!match) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = createToken(user);
    return res.json({
      token,
      user: publicUser(user),
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Could not log in.' });
  }
});

router.get('/me', authRequired, async (req, res) => {
  try {
    const result = await query(
      'SELECT id, name, email, role FROM users WHERE id = $1',
      [req.user.id]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }
    return res.json({ user: publicUser(result.rows[0]) });
  } catch (err) {
    console.error('Me error:', err);
    return res.status(500).json({ error: 'Could not load profile.' });
  }
});

module.exports = router;
