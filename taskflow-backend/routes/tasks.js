const express = require('express');
const db = require('../db');
const { authenticate, requireElevated } = require('../middleware/auth');

const router = express.Router();

// GET /api/tasks?userId=xxx
router.get('/', authenticate, async (req, res) => {
  try {
    const isElevated = req.user.role === 'admin' || req.user.role === 'manager';
    let userId = req.query.userId;

    // Regular users can only see their own tasks
    if (!isElevated) userId = req.user.id;

    const result = userId
      ? await db.query(
          `SELECT * FROM tasks WHERE user_id = $1 ORDER BY created_at DESC`,
          [userId]
        )
      : await db.query(`SELECT * FROM tasks ORDER BY created_at DESC`);

    // Normalize to frontend-compatible shape
    const tasks = result.rows.map(normalizeTask);
    res.json(tasks);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/tasks
router.post('/', authenticate, async (req, res) => {
  try {
    const {
      userId, title, requestor, priority, start, deadline,
      description = [], isMultiPersonnel = false, multiGroupId = null
    } = req.body;

    const isElevated = req.user.role === 'admin' || req.user.role === 'manager';
    const targetUserId = isElevated && userId ? userId : req.user.id;

    const result = await db.query(
      `INSERT INTO tasks
         (user_id, added_by, title, requestor, priority, start_time, deadline,
          description, is_multi_personnel, multi_group_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING *`,
      [targetUserId, req.user.id, title, requestor, priority,
       new Date(start), new Date(deadline),
       JSON.stringify(description), isMultiPersonnel, multiGroupId]
    );
    res.status(201).json(normalizeTask(result.rows[0]));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/tasks/:id
router.put('/:id', authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await db.query('SELECT * FROM tasks WHERE id = $1', [id]);
    if (!existing.rows[0]) return res.status(404).json({ error: 'Task not found' });

    const task = existing.rows[0];
    const isElevated = req.user.role === 'admin' || req.user.role === 'manager';
    const isOwner = task.user_id === req.user.id;
    if (!isElevated && !isOwner) return res.status(403).json({ error: 'Forbidden' });

    const {
      title, requestor, priority, start, deadline, description,
      done, doneAt, cancelled, cancelReason
    } = req.body;

    const fields = [];
    const values = [];
    let i = 1;

    if (title !== undefined)        { fields.push(`title = $${i++}`);        values.push(title); }
    if (requestor !== undefined)    { fields.push(`requestor = $${i++}`);    values.push(requestor); }
    if (priority !== undefined)     { fields.push(`priority = $${i++}`);     values.push(priority); }
    if (start !== undefined)        { fields.push(`start_time = $${i++}`);   values.push(new Date(start)); }
    if (deadline !== undefined)     { fields.push(`deadline = $${i++}`);     values.push(new Date(deadline)); }
    if (description !== undefined)  { fields.push(`description = $${i++}`);  values.push(JSON.stringify(description)); }
    if (done !== undefined)         { fields.push(`done = $${i++}`);         values.push(done); }
    if (doneAt !== undefined)       { fields.push(`done_at = $${i++}`);      values.push(doneAt ? new Date(doneAt) : null); }
    if (cancelled !== undefined)    { fields.push(`cancelled = $${i++}`);    values.push(cancelled); }
    if (cancelReason !== undefined) { fields.push(`cancel_reason = $${i++}`); values.push(cancelReason); }

    if (fields.length === 0) return res.status(400).json({ error: 'Nothing to update' });

    fields.push(`updated_at = NOW()`);
    values.push(id);

    const result = await db.query(
      `UPDATE tasks SET ${fields.join(', ')} WHERE id = $${i} RETURNING *`,
      values
    );
    res.json(normalizeTask(result.rows[0]));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/tasks/:id
router.delete('/:id', authenticate, async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await db.query('SELECT * FROM tasks WHERE id = $1', [id]);
    if (!existing.rows[0]) return res.status(404).json({ error: 'Not found' });

    const task = existing.rows[0];
    const isElevated = req.user.role === 'admin' || req.user.role === 'manager';
    const isOwner = task.user_id === req.user.id;
    if (!isElevated && !isOwner) return res.status(403).json({ error: 'Forbidden' });

    await db.query('DELETE FROM tasks WHERE id = $1', [id]);
    res.json({ deleted: id });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Normalize DB row to frontend shape
function normalizeTask(row) {
  return {
    id: row.id,
    userId: row.user_id,
    addedBy: row.added_by,
    title: row.title,
    requestor: row.requestor,
    priority: row.priority,
    start: row.start_time ? row.start_time.toISOString() : null,
    deadline: row.deadline ? row.deadline.toISOString() : null,
    description: row.description || [],
    done: row.done,
    doneAt: row.done_at ? row.done_at.toISOString() : null,
    cancelled: row.cancelled,
    cancelReason: row.cancel_reason,
    isMultiPersonnel: row.is_multi_personnel,
    multiGroupId: row.multi_group_id,
    createdAt: row.created_at ? row.created_at.toISOString() : null,
    updatedAt: row.updated_at ? row.updated_at.toISOString() : null,
  };
}

module.exports = router;
