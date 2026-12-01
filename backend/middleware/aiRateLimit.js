const { createHash } = require('node:crypto');
const { withTransaction } = require('../config/db');

// Shared PostgreSQL counters work across restarts and multiple API instances.
const aiRateLimit = async (req, res, next) => {
  const windowMs = 60 * 60 * 1000;
  const windowId = Math.floor(Date.now() / windowMs);
  const uid = createHash('sha256').update(req.user.uid).digest('hex');
  const limit = Number(process.env.AI_REQUESTS_PER_HOUR || 20);
  const globalLimit = Number(process.env.AI_GLOBAL_REQUESTS_PER_HOUR || 200);

  if (!Number.isInteger(limit) || limit < 1 || !Number.isInteger(globalLimit) || globalLimit < 1) {
    return res.status(503).json({ error: 'AI usage limits are not configured correctly.' });
  }

  try {
    const allowed = await withTransaction(async (client) => {
      const userKey = `ai_${uid}`;
      const globalKey = 'ai_global';

      const existing = await client.query(
        'SELECT key, window_id, count FROM ai_rate_limits WHERE key = ANY($1::text[]) FOR UPDATE',
        [[userKey, globalKey]]
      );

      const map = new Map(existing.rows.map((row) => [row.key, row]));
      const userRow = map.get(userKey);
      const globalRow = map.get(globalKey);

      const userCount = userRow && Number(userRow.window_id) === windowId ? Number(userRow.count) : 0;
      const globalCount = globalRow && Number(globalRow.window_id) === windowId ? Number(globalRow.count) : 0;

      if (userCount >= limit || globalCount >= globalLimit) {
        return false;
      }

      for (const [key, count] of [
        [userKey, userCount + 1],
        [globalKey, globalCount + 1],
      ]) {
        await client.query(
          `INSERT INTO ai_rate_limits (key, window_id, count)
           VALUES ($1, $2, $3)
           ON CONFLICT (key) DO UPDATE SET window_id = EXCLUDED.window_id, count = EXCLUDED.count`,
          [key, windowId, count]
        );
      }

      return true;
    });

    if (!allowed) {
      res.set('Retry-After', String(Math.ceil(((windowId + 1) * windowMs - Date.now()) / 1000)));
      return res.status(429).json({ error: 'AI usage limit reached. Please try again later.' });
    }
    next();
  } catch {
    res.status(503).json({ error: 'AI usage checking is unavailable. Please try again later.' });
  }
};

module.exports = { aiRateLimit };
