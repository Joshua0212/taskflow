const express = require('express');
const db = require('../db');
const { authenticate, requireElevated } = require('../middleware/auth');

const router = express.Router();

// GET /api/leaves
router.get('/', authenticate, async (req, res) => {
  try {
    const isElevated = req.user.role === 'admin' || req.user.role === 'manager';
    const result = isElevated
      ? await db.query('SELECT * FROM leaves ORDER BY start_date DESC')
      : await db.query('SELECT * FROM leaves WHERE user_id = $1 ORDER BY start_date DESC', [req.user.id]);

    res.json(result.rows.map(normalizeLeave));
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/leaves
router.post('/', authenticate, requireElevated, async (req, res) => {
  try {
    const { userId, type, startDate, endDate, reason } = req.body;
    if (!userId || !type || !startDate || !endDate) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    const result = await db.query(
      `INSERT INTO leaves (user_id, created_by, type, start_date, end_date, reason)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [userId, req.user.id, type, startDate, endDate, reason || null]
    );
    res.status(201).json(normalizeLeave(result.rows[0]));
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/leaves/:id
router.put('/:id', authenticate, requireElevated, async (req, res) => {
  try {
    const { id } = req.params;
    const { userId, type, startDate, endDate, reason } = req.body;

    const result = await db.query(
      `UPDATE leaves SET user_id=$1, type=$2, start_date=$3, end_date=$4,
       reason=$5, updated_at=NOW() WHERE id=$6 RETURNING *`,
      [userId, type, startDate, endDate, reason || null, id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Not found' });
    res.json(normalizeLeave(result.rows[0]));
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/leaves/:id
router.delete('/:id', authenticate, requireElevated, async (req, res) => {
  try {
    const { id } = req.params;
    const result = await db.query('DELETE FROM leaves WHERE id=$1 RETURNING id', [id]);
    if (!result.rows[0]) return res.status(404).json({ error: 'Not found' });
    res.json({ deleted: id });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

function normalizeLeave(row) {
  return {
    id: row.id,
    userId: row.user_id,
    createdBy: row.created_by,
    type: row.type,
    startDate: row.start_date,
    endDate: row.end_date,
    reason: row.reason,
    createdAt: row.created_at ? row.created_at.toISOString() : null,
    updatedAt: row.updated_at ? row.updated_at.toISOString() : null,
  };
}

module.exports = router;
