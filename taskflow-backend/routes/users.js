const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { authenticate, requireAdmin, requireElevated } = require('../middleware/auth');

const router = express.Router();

// GET /api/users — admin/manager sees all, user sees only self
router.get('/', authenticate, async (req, res) => {
  try {
    let result;
    if (req.user.role === 'admin' || req.user.role === 'manager') {
      result = await db.query(
        'SELECT id, username, name, role, created_at FROM users ORDER BY created_at ASC'
      );
    } else {
      result = await db.query(
        'SELECT id, username, name, role FROM users WHERE id = $1', [req.user.id]
      );
    }
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/users — admin only
router.post('/', authenticate, requireAdmin, async (req, res) => {
  try {
    const { username, password, name, role } = req.body;
    if (!username || !password || !name || !role) {
      return res.status(400).json({ error: 'All fields required' });
    }
    const validRoles = ['admin', 'manager', 'user'];
    if (!validRoles.includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }

    const hash = await bcrypt.hash(password, 10);
    const result = await db.query(
      `INSERT INTO users (username, password, name, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, username, name, role, created_at`,
      [username.trim().toLowerCase(), hash, name.trim(), role]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Username already exists' });
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/users/:id — admin only (or user changing own password)
router.put('/:id', authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const isAdmin = req.user.role === 'admin';
    const isSelf = req.user.id === id;

    if (!isAdmin && !isSelf) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const { name, role, password } = req.body;
    const fields = [];
    const values = [];
    let i = 1;

    if (name) { fields.push(`name = $${i++}`); values.push(name.trim()); }
    if (role && isAdmin) { fields.push(`role = $${i++}`); values.push(role); }
    if (password) {
      const hash = await bcrypt.hash(password, 10);
      fields.push(`password = $${i++}`);
      values.push(hash);
    }
    if (fields.length === 0) return res.status(400).json({ error: 'Nothing to update' });

    fields.push(`updated_at = NOW()`);
    values.push(id);

    const result = await db.query(
      `UPDATE users SET ${fields.join(', ')} WHERE id = $${i} RETURNING id, username, name, role`,
      values
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'User not found' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/users/:id — admin only
router.delete('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    if (id === 'admin-001') return res.status(403).json({ error: 'Cannot delete root admin' });
    const result = await db.query('DELETE FROM users WHERE id = $1 RETURNING id', [id]);
    if (!result.rows[0]) return res.status(404).json({ error: 'User not found' });
    res.json({ deleted: id });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
