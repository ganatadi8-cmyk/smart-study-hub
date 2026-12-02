const { createHash, randomUUID } = require('node:crypto');
const { query, withTransaction } = require('../config/db');

const VALID_BRANCHES = new Set(['CSE', 'IT', 'ECE', 'EEE', 'MECH', 'CIVIL', 'AI', 'AERO', 'CHEM']);

const getTests = async (req, res) => {
  try {
    const params = [];
    let sql = 'SELECT id, subject, branch, duration_minutes, created_by, questions FROM tests';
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
        durationMinutes: Number(row.duration_minutes) || 10,
        createdBy: row.created_by || undefined,
        questions: questions.map((q) => ({ question: q.question, options: q.options })),
      });
    }
    res.json(tests);
  } catch {
    res.status(503).json({ error: 'Failed to load tests.' });
  }
};

const createTest = async (req, res) => {
  const { subject, branch, durationMinutes = 10, questions } = req.body || {};
  if (typeof subject !== 'string' || !subject.trim() || subject.trim().length > 120) {
    return res.status(400).json({ error: 'Subject must be between 1 and 120 characters.' });
  }
  if (!VALID_BRANCHES.has(branch)) {
    return res.status(400).json({ error: 'Select a valid engineering branch.' });
  }
  const duration = Number(durationMinutes);
  if (!Number.isInteger(duration) || duration < 1 || duration > 180) {
    return res.status(400).json({ error: 'Duration must be between 1 and 180 minutes.' });
  }
  if (!Array.isArray(questions) || questions.length < 1 || questions.length > 50) {
    return res.status(400).json({ error: 'Provide between 1 and 50 questions.' });
  }

  const sanitizedQuestions = [];
  for (let i = 0; i < questions.length; i += 1) {
    const q = questions[i];
    if (!q || typeof q.question !== 'string' || !q.question.trim() || q.question.trim().length > 500) {
      return res.status(400).json({ error: `Question ${i + 1} must be 1–500 characters.` });
    }
    if (!Array.isArray(q.options) || q.options.length < 2 || q.options.length > 6) {
      return res.status(400).json({ error: `Question ${i + 1} must have 2 to 6 options.` });
    }
    const cleanOptions = q.options.map((opt) => (typeof opt === 'string' ? opt.trim() : '')).filter(Boolean);
    if (cleanOptions.length !== q.options.length || new Set(cleanOptions).size !== cleanOptions.length) {
      return res.status(400).json({ error: `Question ${i + 1} options must be non-empty and unique.` });
    }
    if (typeof q.correctAnswer !== 'string' || !cleanOptions.includes(q.correctAnswer.trim())) {
      return res.status(400).json({ error: `Question ${i + 1} must specify a valid correct answer from its options.` });
    }
    sanitizedQuestions.push({
      question: q.question.trim(),
      options: cleanOptions,
      correctAnswer: q.correctAnswer.trim(),
    });
  }

  const slug = subject.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'test';
  const id = `${slug}-${randomUUID().slice(0, 8)}`;

  try {
    await query(
      `INSERT INTO tests (id, subject, branch, duration_minutes, created_by, questions)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
      [id, subject.trim(), branch, duration, req.user.uid, JSON.stringify(sanitizedQuestions)]
    );
    res.status(201).json({
      message: 'Mock test created.',
      test: {
        id,
        subject: subject.trim(),
        branch,
        durationMinutes: duration,
        createdBy: req.user.uid,
        questions: sanitizedQuestions.map((q) => ({ question: q.question, options: q.options })),
      },
    });
  } catch (error) {
    console.error('Error creating test:', error);
    res.status(503).json({ error: 'Unable to create mock test.' });
  }
};

const deleteTest = async (req, res) => {
  try {
    const existing = await query('SELECT id, created_by FROM tests WHERE id = $1', [req.params.testId]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Test not found.' });
    }
    const row = existing.rows[0];
    if (row.created_by !== req.user.uid && req.user.role !== 'Admin') {
      return res.status(403).json({ error: 'Not authorized to delete this test.' });
    }
    await query('DELETE FROM tests WHERE id = $1', [req.params.testId]);
    res.json({ message: 'Test deleted.' });
  } catch (error) {
    console.error('Error deleting test:', error);
    res.status(503).json({ error: 'Unable to delete test.' });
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

module.exports = { getTests, createTest, deleteTest, submitTest };
