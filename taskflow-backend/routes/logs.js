const express = require('express');
const db = require('../db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// GET /api/logs
router.get('/', authenticate, async (req, res) => {
  try {
    const isAdmin = req.user.role === 'admin';
    const result = isAdmin
      ? await db.query(`SELECT * FROM logs ORDER BY timestamp DESC LIMIT 500`)
      : await db.query(`SELECT * FROM logs WHERE user_id=$1 ORDER BY timestamp DESC LIMIT 200`, [req.user.id]);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/logs
router.post('/', authenticate, async (req, res) => {
  try {
    const { taskId, taskTitle, action, actorName, userId } = req.body;
    const result = await db.query(
      `INSERT INTO logs (task_id, task_title, action, actor_name, user_id)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [taskId || null, taskTitle, action, actorName, userId || req.user.id]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
