const crypto = require('node:crypto');
const { query, withTransaction } = require('../config/db');

function formatDiscussion(row) {
  return {
    id: row.id,
    user: row.user_name,
    role: row.user_role,
    question: row.question,
    timestamp: row.created_at,
    replies: Array.isArray(row.replies) ? row.replies : [],
  };
}

const getDiscussions = async (req, res) => {
  try {
    const result = await query(
      `SELECT id, user_name, user_role, question, replies, created_at
       FROM discussions
       ORDER BY created_at DESC`
    );
    res.status(200).json(result.rows.map(formatDiscussion));
  } catch (error) {
    console.error('Error fetching discussions:', error);
    res.status(500).json({ error: 'Failed to load discussions' });
  }
};

const postDiscussion = async (req, res) => {
  try {
    const { question } = req.body || {};
    if (typeof question !== 'string' || !question.trim() || question.trim().length > 4000) {
      return res.status(400).json({ error: 'Question must be a non-empty string up to 4,000 characters.' });
    }
    if (!req.user || !req.user.uid) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const id = crypto.randomUUID();
    const userName = req.user.name || 'Anonymous';
    const userRole = req.user.role || 'Student';
    const createdAt = new Date().toISOString();

    const inserted = await query(
      `INSERT INTO discussions (id, user_id, user_name, user_role, question, replies, created_at)
       VALUES ($1, $2, $3, $4, $5, '[]'::jsonb, $6)
       RETURNING id, user_name, user_role, question, replies, created_at`,
      [id, req.user.uid, userName, userRole, question.trim(), createdAt]
    );

    res.status(201).json({
      message: 'Discussion posted',
      discussion: formatDiscussion(inserted.rows[0]),
    });
  } catch (error) {
    console.error('Error posting discussion:', error);
    res.status(500).json({ error: 'Failed to post discussion' });
  }
};

const replyToDiscussion = async (req, res) => {
  try {
    const { id } = req.params;
    const { message } = req.body || {};

    if (typeof message !== 'string' || !message.trim() || message.trim().length > 4000) {
      return res.status(400).json({ error: 'Reply message must be a non-empty string up to 4,000 characters.' });
    }
    if (!req.user || !req.user.uid) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const newReply = {
      id: `reply_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      user: req.user.name || 'Anonymous',
      role: req.user.role || 'Student',
      message: message.trim(),
      timestamp: new Date().toISOString(),
    };

    const saved = await withTransaction(async (client) => {
      const existing = await client.query(
        'SELECT replies FROM discussions WHERE id = $1 FOR UPDATE',
        [id]
      );
      if (existing.rows.length === 0) return false;
      const replies = Array.isArray(existing.rows[0].replies)
        ? [...existing.rows[0].replies, newReply]
        : [newReply];
      await client.query('UPDATE discussions SET replies = $1::jsonb WHERE id = $2', [
        JSON.stringify(replies),
        id,
      ]);
      return true;
    });

    if (!saved) {
      return res.status(404).json({ error: 'Discussion thread not found' });
    }

    res.status(201).json({ message: 'Reply posted successfully', reply: newReply });
  } catch (error) {
    console.error('Error replying to discussion:', error);
    res.status(500).json({ error: 'Failed to post reply' });
  }
};

module.exports = {
  getDiscussions,
  postDiscussion,
  replyToDiscussion,
};
