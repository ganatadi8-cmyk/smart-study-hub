const { createHash } = require('node:crypto');
const { query, withTransaction } = require('../config/db');

const getTests = async (req, res) => {
  try {
    const params = [];
    let sql = 'SELECT id, subject, branch, questions FROM tests';
    if (req.query.branch) {
      params.push(req.query.branch);
      sql += ` WHERE branch = $${params.length}`;
    }
    const result = await query(sql, params);
    const tests = [];
    for (const row of result.rows) {
      if (req.query.subject && row.subject !== req.query.subject) continue;
      const questions = Array.isArray(row.questions) ? row.questions : [];
      // Explicit allowlist: never send answer keys or instructor-only fields.
      tests.push({
        id: row.id,
        subject: row.subject,
        branch: row.branch,
        questions: questions.map((q) => ({ question: q.question, options: q.options })),
      });
    }
    res.json(tests);
  } catch {
    res.status(503).json({ error: 'Failed to load tests.' });
  }
};

const submitTest = async (req, res) => {
  const { answers } = req.body || {};
  if (!answers || typeof answers !== 'object' || Array.isArray(answers)) {
    return res.status(400).json({ error: 'Answers must be an object indexed by question number.' });
  }
  const testId = req.params.testId;
  if (!testId || testId.length > 200 || testId.includes('/')) {
    return res.status(400).json({ error: 'Invalid test ID.' });
  }
  const attemptId = createHash('sha256')
    .update(JSON.stringify([req.user.uid, testId]))
    .digest('hex');

  try {
    const result = await withTransaction(async (client) => {
      const previous = await client.query(
        'SELECT result FROM test_attempts WHERE id = $1 FOR UPDATE',
        [attemptId]
      );
      if (previous.rows.length > 0) {
        return { ...previous.rows[0].result, alreadySubmitted: true };
      }

      const testRes = await client.query('SELECT questions FROM tests WHERE id = $1', [testId]);
      if (testRes.rows.length === 0) {
        throw Object.assign(new Error('Test not found.'), { status: 404 });
      }
      const questions = testRes.rows[0].questions;
      if (!Array.isArray(questions) || !questions.length) {
        throw Object.assign(new Error('Test is not ready.'), { status: 409 });
      }
      if (
        Object.keys(answers).length !== questions.length ||
        questions.some((q, i) => typeof answers[i] !== 'string' || !q.options.includes(answers[i]))
      ) {
        throw Object.assign(new Error('Select one valid answer for every question.'), { status: 400 });
      }

      const results = questions.map((q, i) => ({
        question: q.question,
        selected: answers[i],
        correct: q.correctAnswer,
        isCorrect: answers[i] === q.correctAnswer,
      }));
      const score = results.filter((r) => r.isCorrect).length * 10;
      const payload = {
        score,
        totalPossible: questions.length * 10,
        results,
        alreadySubmitted: false,
      };

      const inserted = await client.query(
        `INSERT INTO test_attempts (id, user_id, test_id, result, submitted_at)
         VALUES ($1, $2, $3, $4::jsonb, $5)
         ON CONFLICT (id) DO NOTHING
         RETURNING id`,
        [attemptId, req.user.uid, testId, JSON.stringify(payload), new Date().toISOString()]
      );

      if (inserted.rows.length === 0) {
        const retry = await client.query('SELECT result FROM test_attempts WHERE id = $1', [attemptId]);
        return { ...retry.rows[0].result, alreadySubmitted: true };
      }

      await client.query('UPDATE users SET test_score = test_score + $1 WHERE id = $2', [
        score,
        req.user.uid,
      ]);

      return payload;
    });

    res.json(result);
  } catch (error) {
    res.status(error.status || 503).json({
      error: error.status ? error.message : 'Unable to save your submission. Please retry.',
    });
  }
};

module.exports = { getTests, submitTest };
