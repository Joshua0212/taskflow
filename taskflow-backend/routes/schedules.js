const express = require('express');
const db = require('../db');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// GET /api/schedules
router.get('/', authenticate, async (req, res) => {
  try {
    const result = await db.query('SELECT * FROM work_schedules ORDER BY created_at ASC');
    res.json(result.rows.map(normalizeSchedule));
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/schedules
router.post('/', authenticate, requireAdmin, async (req, res) => {
  try {
    const { name, startHour, endHour } = req.body;
    if (!name || startHour == null || endHour == null) {
      return res.status(400).json({ error: 'Missing fields' });
    }
    const result = await db.query(
      `INSERT INTO work_schedules (name, start_hour, end_hour) VALUES ($1,$2,$3) RETURNING *`,
      [name, startHour, endHour]
    );
    res.status(201).json(normalizeSchedule(result.rows[0]));
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/schedules/:id/activate
router.put('/:id/activate', authenticate, requireAdmin, async (req, res) => {
  try {
    await db.query('UPDATE work_schedules SET active=FALSE');
    const result = await db.query(
      'UPDATE work_schedules SET active=TRUE WHERE id=$1 RETURNING *', [req.params.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Not found' });
    res.json(normalizeSchedule(result.rows[0]));
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/schedules/:id
router.delete('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const sched = await db.query('SELECT * FROM work_schedules WHERE id=$1', [req.params.id]);
    if (!sched.rows[0]) return res.status(404).json({ error: 'Not found' });
    if (sched.rows[0].active) return res.status(400).json({ error: 'Cannot delete active schedule' });
    const count = await db.query('SELECT COUNT(*) FROM work_schedules');
    if (parseInt(count.rows[0].count) <= 1) return res.status(400).json({ error: 'Must have at least one schedule' });
    await db.query('DELETE FROM work_schedules WHERE id=$1', [req.params.id]);
    res.json({ deleted: req.params.id });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

function normalizeSchedule(row) {
  return {
    id: row.id,
    name: row.name,
    start: row.start_hour,
    end: row.end_hour,
    active: row.active,
    createdAt: row.created_at ? row.created_at.toISOString() : null,
  };
}

module.exports = router;
