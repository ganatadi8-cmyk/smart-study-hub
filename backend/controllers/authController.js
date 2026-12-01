const crypto = require('node:crypto');
const { query } = require('../config/db');
const { hashPassword, verifyPassword, signToken } = require('../utils/auth');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatUser(row) {
  return {
    uid: row.id,
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    emailVerified: Boolean(row.email_verified),
    testScore: Number(row.test_score) || 0,
    resourcesUploaded: Number(row.resources_uploaded) || 0,
    createdAt: row.created_at,
  };
}

const signup = async (req, res) => {
  try {
    const { name, email, password } = req.body || {};
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 100) {
      return res.status(400).json({ error: 'Please provide your full name (1–100 characters).' });
    }
    if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim()) || email.trim().length > 254) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
      return res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const id = crypto.randomUUID();
    const passwordHash = await hashPassword(password);
    const createdAt = new Date().toISOString();
    const inserted = await query(
      `INSERT INTO users (id, name, email, password_hash, role, email_verified, test_score, resources_uploaded, token_version, created_at)
       VALUES ($1, $2, $3, $4, 'Student', TRUE, 0, 0, 0, $5)
       RETURNING id, name, email, role, email_verified, test_score, resources_uploaded, token_version, created_at`,
      [id, name.trim(), normalizedEmail, passwordHash, createdAt]
    );

    const row = inserted.rows[0];
    const token = signToken(row);
    res.status(201).json({ token, user: formatUser(row) });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
    console.error('Signup failed:', error);
    res.status(503).json({ error: 'Unable to create account right now. Please try again.' });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const result = await query(
      `SELECT id, name, email, password_hash, role, email_verified, test_score, resources_uploaded, token_version, created_at
       FROM users WHERE email = $1`,
      [normalizedEmail]
    );

    const row = result.rows[0];
    if (!row || !(await verifyPassword(password, row.password_hash))) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signToken(row);
    res.json({ token, user: formatUser(row) });
  } catch (error) {
    console.error('Login failed:', error);
    res.status(503).json({ error: 'Unable to sign in right now. Please try again.' });
  }
};

const logout = async (req, res) => {
  try {
    await query('UPDATE users SET token_version = token_version + 1 WHERE id = $1', [req.user.uid]);
    res.json({ message: 'Signed out.' });
  } catch (error) {
    console.error('Logout failed:', error);
    res.status(503).json({ error: 'Unable to sign out right now.' });
  }
};

module.exports = { signup, login, logout, formatUser };
