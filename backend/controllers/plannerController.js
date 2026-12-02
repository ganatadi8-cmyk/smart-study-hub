const crypto = require('node:crypto');
const { query } = require('../config/db');

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function formatTask(row) {
  return {
    id: row.id,
    title: row.title,
    subject: row.subject || '',
    kind: row.kind === 'exam' ? 'exam' : 'task',
    dueDate: row.due_date || '',
    completed: Boolean(row.completed),
    createdAt: row.created_at,
  };
}

const getPlannerItems = async (req, res) => {
  try {
    const result = await query(
      `SELECT id, title, subject, kind, due_date, completed, created_at
       FROM study_tasks
       WHERE user_id = $1
       ORDER BY completed ASC, NULLIF(due_date, '') ASC NULLS LAST, created_at DESC`,
      [req.user.uid]
    );
    res.json(result.rows.map(formatTask));
  } catch (error) {
    console.error('Error fetching planner items:', error);
    res.status(503).json({ error: 'Unable to load study planner.' });
  }
};

const createPlannerItem = async (req, res) => {
  const { title, subject = '', kind = 'task', dueDate = '' } = req.body || {};
  if (typeof title !== 'string' || !title.trim() || title.trim().length > 200) {
    return res.status(400).json({ error: 'Title must be between 1 and 200 characters.' });
  }
  if (typeof subject !== 'string' || subject.trim().length > 100) {
    return res.status(400).json({ error: 'Subject must be 100 characters or fewer.' });
  }
  if (!['task', 'exam'].includes(kind)) {
    return res.status(400).json({ error: 'Kind must be task or exam.' });
  }
  if (typeof dueDate !== 'string' || (dueDate.trim() && !DATE_RE.test(dueDate.trim()))) {
    return res.status(400).json({ error: 'Due date must be formatted as YYYY-MM-DD.' });
  }

  try {
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const inserted = await query(
      `INSERT INTO study_tasks (id, user_id, title, subject, kind, due_date, completed, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, FALSE, $7)
       RETURNING id, title, subject, kind, due_date, completed, created_at`,
      [id, req.user.uid, title.trim(), subject.trim(), kind, dueDate.trim(), createdAt]
    );
    res.status(201).json(formatTask(inserted.rows[0]));
  } catch (error) {
    console.error('Error creating planner item:', error);
    res.status(503).json({ error: 'Unable to save study item.' });
  }
};

const updatePlannerItem = async (req, res) => {
  const { id } = req.params;
  const { completed, title, subject, dueDate } = req.body || {};

  try {
    const existing = await query(
      'SELECT id, title, subject, kind, due_date, completed FROM study_tasks WHERE id = $1 AND user_id = $2',
      [id, req.user.uid]
    );
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Study item not found.' });
    }
    const row = existing.rows[0];

    const nextCompleted = typeof completed === 'boolean' ? completed : Boolean(row.completed);
    const nextTitle =
      typeof title === 'string' && title.trim() && title.trim().length <= 200
        ? title.trim()
        : row.title;
    const nextSubject =
      typeof subject === 'string' && subject.trim().length <= 100 ? subject.trim() : row.subject;
    const nextDueDate =
      typeof dueDate === 'string' && (!dueDate.trim() || DATE_RE.test(dueDate.trim()))
        ? dueDate.trim()
        : row.due_date;

    const updated = await query(
      `UPDATE study_tasks
       SET completed = $1, title = $2, subject = $3, due_date = $4
       WHERE id = $5 AND user_id = $6
       RETURNING id, title, subject, kind, due_date, completed, created_at`,
      [nextCompleted, nextTitle, nextSubject, nextDueDate, id, req.user.uid]
    );

    res.json(formatTask(updated.rows[0]));
  } catch (error) {
    console.error('Error updating planner item:', error);
    res.status(503).json({ error: 'Unable to update study item.' });
  }
};

const deletePlannerItem = async (req, res) => {
  try {
    const deleted = await query(
      'DELETE FROM study_tasks WHERE id = $1 AND user_id = $2 RETURNING id',
      [req.params.id, req.user.uid]
    );
    if (deleted.rows.length === 0) {
      return res.status(404).json({ error: 'Study item not found.' });
    }
    res.json({ message: 'Deleted.' });
  } catch (error) {
    console.error('Error deleting planner item:', error);
    res.status(503).json({ error: 'Unable to delete study item.' });
  }
};

module.exports = {
  getPlannerItems,
  createPlannerItem,
  updatePlannerItem,
  deletePlannerItem,
};
