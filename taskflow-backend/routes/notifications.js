const express = require('express');
const db = require('../db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// GET /api/notifications — own notifications only
router.get('/', authenticate, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT * FROM notifications WHERE user_id = $1 ORDER BY timestamp DESC LIMIT 100`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/notifications — elevated users can push to any user
router.post('/', authenticate, async (req, res) => {
  try {
    const { userId, title, body, taskId, metadata } = req.body;
    const isElevated = req.user.role === 'admin' || req.user.role === 'manager';
    const targetId = isElevated && userId ? userId : req.user.id;

    const result = await db.query(
      `INSERT INTO notifications (user_id, title, body, task_id, metadata)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [targetId, title, body || null, taskId || null, metadata ? JSON.stringify(metadata) : null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/notifications/:id/read
router.put('/:id/read', authenticate, async (req, res) => {
  try {
    const result = await db.query(
      `UPDATE notifications SET read=TRUE WHERE id=$1 AND user_id=$2 RETURNING *`,
      [req.params.id, req.user.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Not found' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/notifications/read-all
router.put('/read-all', authenticate, async (req, res) => {
  try {
    await db.query(
      `UPDATE notifications SET read=TRUE WHERE user_id=$1`, [req.user.id]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
