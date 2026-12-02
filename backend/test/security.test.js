const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const state = {
  users: new Map(),
  resources: new Map(),
  resourceChunks: new Map(),
  bookmarks: new Set(),
  studyTasks: new Map(),
  tests: new Map(),
  testAttempts: new Map(),
  discussions: new Map(),
  aiRateLimits: new Map(),
};

let txQueue = Promise.resolve();
let dbUnavailable = false;
let server;
let limiterServer;
let base;
let limiterBase;

function normalizeSql(sql) {
  return sql.replace(/\s+/g, ' ').trim();
}

async function runSql(sql, params = []) {
  if (dbUnavailable) throw new Error('database unavailable');
  const q = normalizeSql(sql);

  if (q === 'SELECT 1') return { rows: [{ '?column?': 1 }] };

  // USERS
  if (q.startsWith('SELECT id FROM users WHERE email = $1')) {
    const row = [...state.users.values()].find((u) => u.email === params[0]);
    return { rows: row ? [{ id: row.id }] : [] };
  }
  if (q.startsWith('INSERT INTO users')) {
    const [id, name, email, password_hash, created_at] = params;
    if ([...state.users.values()].some((u) => u.email === email)) {
      throw Object.assign(new Error('duplicate email'), { code: '23505' });
    }
    const row = {
      id,
      name,
      email,
      password_hash,
      role: 'Student',
      email_verified: true,
      test_score: 0,
      resources_uploaded: 0,
      token_version: 0,
      created_at,
    };
    state.users.set(id, row);
    return { rows: [{ ...row }] };
  }
  if (q.includes('FROM users WHERE email = $1')) {
    const row = [...state.users.values()].find((u) => u.email === params[0]);
    return { rows: row ? [{ ...row }] : [] };
  }
  if (q.startsWith('UPDATE users SET role = $1, token_version = token_version + 1 WHERE id = $2')) {
    const u = state.users.get(params[1]);
    if (!u) return { rows: [] };
    u.role = params[0];
    u.token_version += 1;
    return { rows: [{ ...u }] };
  }
  if (q.startsWith('UPDATE users SET token_version = token_version + 1 WHERE id = $1')) {
    const row = state.users.get(params[0]);
    if (row) row.token_version += 1;
    return { rows: [] };
  }
  if (q.includes('FROM users WHERE id = $1')) {
    const row = state.users.get(params[0]);
    return { rows: row ? [{ ...row }] : [] };
  }
  if (q.includes('FROM users ORDER BY created_at DESC')) {
    const rows = [...state.users.values()]
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
      .map((r) => ({ ...r }));
    return { rows };
  }
  if (q.startsWith('DELETE FROM users WHERE id = $1')) {
    const existed = state.users.delete(params[0]);
    return { rows: existed ? [{ id: params[0] }] : [] };
  }
  if (q.includes("FROM users WHERE role = 'Student'")) {
    return {
      rows: [...state.users.values()]
        .filter((u) => u.role === 'Student')
        .map((u) => ({ ...u })),
    };
  }
  if (q.startsWith('UPDATE users SET resources_uploaded = resources_uploaded + 1 WHERE id = $1')) {
    const u = state.users.get(params[0]);
    if (u) u.resources_uploaded += 1;
    return { rows: [] };
  }
  if (q.startsWith('UPDATE users SET resources_uploaded = GREATEST(0, resources_uploaded - 1) WHERE id = $1')) {
    const u = state.users.get(params[0]);
    if (u) u.resources_uploaded = Math.max(0, u.resources_uploaded - 1);
    return { rows: [] };
  }
  if (q.startsWith('UPDATE users SET test_score = test_score + $1 WHERE id = $2')) {
    const u = state.users.get(params[1]);
    if (u) u.test_score += Number(params[0]);
    return { rows: [] };
  }

  // RESOURCES
  if (q.startsWith('INSERT INTO resources')) {
    if (q.includes("'uploading'")) {
      const [id, title, branch, subject, type, description, file_name, mime_type, file_size, chunk_count, uploaded_by, created_at] = params;
      const row = {
        id,
        title,
        branch,
        subject,
        type,
        description,
        video_url: null,
        file_name,
        mime_type,
        file_data: null,
        file_size,
        chunk_count,
        status: 'uploading',
        uploaded_by,
        rating: 0,
        rating_count: 0,
        created_at,
      };
      state.resources.set(id, row);
      return { rows: [{ ...row }] };
    }
    const [
      id,
      title,
      branch,
      subject,
      type,
      description,
      video_url,
      file_name,
      mime_type,
      file_data,
      file_size,
      uploaded_by,
      created_at,
    ] = params;
    const row = {
      id,
      title,
      branch,
      subject,
      type,
      description,
      video_url,
      file_name,
      mime_type,
      file_data: file_data ? Buffer.from(file_data) : null,
      file_size,
      chunk_count: 0,
      status: 'ready',
      uploaded_by,
      rating: 0,
      rating_count: 0,
      created_at,
    };
    state.resources.set(id, row);
    return { rows: [{ ...row }] };
  }
  if (q.startsWith('SELECT id, file_name, chunk_count, uploaded_by, status FROM resources WHERE id = $1')) {
    const r = state.resources.get(params[0]);
    return { rows: r ? [{ id: r.id, file_name: r.file_name, chunk_count: r.chunk_count, uploaded_by: r.uploaded_by, status: r.status }] : [] };
  }
  if (q.startsWith('UPDATE resources SET mime_type = $1 WHERE id = $2')) {
    const r = state.resources.get(params[1]);
    if (r) r.mime_type = params[0];
    return { rows: [] };
  }
  if (q.startsWith('INSERT INTO resource_chunks')) {
    const [resource_id, chunk_index, data] = params;
    state.resourceChunks.set(`${resource_id}:${chunk_index}`, { resource_id, chunk_index, data: Buffer.from(data) });
    return { rows: [] };
  }
  if (q.startsWith('SELECT id, chunk_count, uploaded_by, status FROM resources WHERE id = $1')) {
    const r = state.resources.get(params[0]);
    return { rows: r ? [{ id: r.id, chunk_count: r.chunk_count, uploaded_by: r.uploaded_by, status: r.status }] : [] };
  }
  if (q.includes('FROM resource_chunks WHERE resource_id = $1 ORDER BY chunk_index ASC')) {
    const rows = [...state.resourceChunks.values()]
      .filter((c) => c.resource_id === params[0])
      .sort((a, b) => a.chunk_index - b.chunk_index)
      .map((c) => ({ data: Buffer.from(c.data) }));
    return { rows };
  }
  if (q.includes('FROM resource_chunks WHERE resource_id = $1')) {
    const chunks = [...state.resourceChunks.values()].filter((c) => c.resource_id === params[0]);
    const total_bytes = chunks.reduce((sum, c) => sum + c.data.length, 0);
    return { rows: [{ cnt: chunks.length, total_bytes }] };
  }
  if (q.startsWith("UPDATE resources SET status = 'ready', file_size = $1 WHERE id = $2")) {
    const r = state.resources.get(params[1]);
    if (r) {
      r.status = 'ready';
      r.file_size = params[0];
    }
    return { rows: r ? [{ ...r }] : [] };
  }
  if (q.includes('FROM resource_chunks c JOIN resources r')) {
    const r = state.resources.get(params[0]);
    const c = state.resourceChunks.get(`${params[0]}:${params[1]}`);
    return { rows: r && r.status === 'ready' && c ? [{ data: Buffer.from(c.data) }] : [] };
  }
  if (q.startsWith('SELECT id, uploaded_by, status FROM resources WHERE id = $1')) {
    const r = state.resources.get(params[0]);
    return { rows: r ? [{ id: r.id, uploaded_by: r.uploaded_by, status: r.status }] : [] };
  }
  if (q.startsWith('DELETE FROM resources WHERE id = $1')) {
    state.resources.delete(params[0]);
    for (const key of [...state.resourceChunks.keys()]) {
      if (key.startsWith(`${params[0]}:`)) state.resourceChunks.delete(key);
    }
    return { rows: [] };
  }
  if (q.startsWith('SELECT rating, rating_count FROM resources WHERE id = $1')) {
    const r = state.resources.get(params[0]);
    return { rows: r && r.status === 'ready' ? [{ rating: r.rating, rating_count: r.rating_count }] : [] };
  }
  if (q.startsWith('UPDATE resources SET rating = $1, rating_count = $2 WHERE id = $3')) {
    const r = state.resources.get(params[2]);
    if (r) {
      r.rating = params[0];
      r.rating_count = params[1];
    }
    return { rows: [] };
  }
  if (q.startsWith("SELECT file_name, mime_type, file_data, file_size, chunk_count FROM resources WHERE id = $1")) {
    const r = state.resources.get(params[0]);
    return {
      rows: r && r.status === 'ready'
        ? [{ file_name: r.file_name, mime_type: r.mime_type, file_data: r.file_data, file_size: r.file_size, chunk_count: r.chunk_count }]
        : [],
    };
  }
  if (q.includes("FROM resources WHERE id = $1 AND status = 'ready'")) {
    const r = state.resources.get(params[0]);
    return { rows: r && r.status === 'ready' ? [{ ...r }] : [] };
  }
  if (q.includes('FROM resources')) {
    let rows = [...state.resources.values()].filter((r) => r.status === 'ready');
    if (q.includes('branch = $1') && q.includes('type = $2')) {
      rows = rows.filter((r) => r.branch === params[0] && r.type === params[1]);
    } else if (q.includes('branch = $1')) {
      rows = rows.filter((r) => r.branch === params[0]);
    } else if (q.includes('type = $1')) {
      rows = rows.filter((r) => r.type === params[0]);
    }
    rows.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    return { rows: rows.map((r) => ({ ...r })) };
  }

  // BOOKMARKS
  if (q.includes('FROM bookmarks b JOIN resources r')) {
    const uid = params[0];
    const rows = [];
    for (const key of state.bookmarks) {
      const [bUid, rId] = key.split(':');
      if (bUid === uid) {
        const r = state.resources.get(rId);
        if (r && r.status === 'ready') rows.push({ ...r });
      }
    }
    return { rows };
  }
  if (q.startsWith('INSERT INTO bookmarks')) {
    state.bookmarks.add(`${params[0]}:${params[1]}`);
    return { rows: [] };
  }
  if (q.startsWith('DELETE FROM bookmarks WHERE user_id = $1 AND resource_id = $2')) {
    state.bookmarks.delete(`${params[0]}:${params[1]}`);
    return { rows: [] };
  }

  // STUDY PLANNER
  if (q.includes('FROM study_tasks WHERE user_id = $1')) {
    const rows = [...state.studyTasks.values()]
      .filter((t) => t.user_id === params[0])
      .map((t) => ({ ...t }));
    return { rows };
  }
  if (q.startsWith('INSERT INTO study_tasks')) {
    const [id, user_id, title, subject, kind, due_date, created_at] = params;
    const row = { id, user_id, title, subject, kind, due_date, completed: false, created_at };
    state.studyTasks.set(id, row);
    return { rows: [{ ...row }] };
  }
  if (q.startsWith('SELECT id, title, subject, kind, due_date, completed FROM study_tasks WHERE id = $1 AND user_id = $2')) {
    const t = state.studyTasks.get(params[0]);
    return { rows: t && t.user_id === params[1] ? [{ ...t }] : [] };
  }
  if (q.startsWith('UPDATE study_tasks SET completed = $1')) {
    const [completed, title, subject, due_date, id, user_id] = params;
    const t = state.studyTasks.get(id);
    if (!t || t.user_id !== user_id) return { rows: [] };
    Object.assign(t, { completed, title, subject, due_date });
    return { rows: [{ ...t }] };
  }
  if (q.startsWith('DELETE FROM study_tasks WHERE id = $1 AND user_id = $2')) {
    const t = state.studyTasks.get(params[0]);
    if (!t || t.user_id !== params[1]) return { rows: [] };
    state.studyTasks.delete(params[0]);
    return { rows: [{ id: params[0] }] };
  }

  // TESTS & ATTEMPTS
  if (q.startsWith('SELECT id, subject, branch, duration_minutes, created_by, questions FROM tests')) {
    let rows = [...state.tests.values()];
    if (q.includes('WHERE branch = $1')) {
      rows = rows.filter((t) => t.branch === params[0]);
    }
    return { rows: rows.map((t) => structuredClone(t)) };
  }
  if (q.startsWith('INSERT INTO tests')) {
    const [id, subject, branch, duration_minutes, created_by, questionsJson] = params;
    const row = {
      id,
      subject,
      branch,
      duration_minutes,
      created_by,
      questions: JSON.parse(questionsJson),
      created_at: new Date().toISOString(),
    };
    state.tests.set(id, row);
    return { rows: [] };
  }
  if (q.startsWith('SELECT id, created_by FROM tests WHERE id = $1')) {
    const t = state.tests.get(params[0]);
    return { rows: t ? [{ id: t.id, created_by: t.created_by }] : [] };
  }
  if (q.startsWith('DELETE FROM tests WHERE id = $1')) {
    state.tests.delete(params[0]);
    return { rows: [] };
  }
  if (q.startsWith('SELECT result FROM test_attempts WHERE id = $1')) {
    const a = state.testAttempts.get(params[0]);
    return { rows: a ? [{ result: structuredClone(a.result) }] : [] };
  }
  if (q.startsWith('SELECT questions FROM tests WHERE id = $1')) {
    const t = state.tests.get(params[0]);
    return { rows: t ? [{ questions: structuredClone(t.questions) }] : [] };
  }
  if (q.startsWith('INSERT INTO test_attempts')) {
    const [id, user_id, test_id, resultJson, submitted_at] = params;
    if (state.testAttempts.has(id)) return { rows: [] };
    state.testAttempts.set(id, {
      id,
      user_id,
      test_id,
      result: JSON.parse(resultJson),
      submitted_at,
    });
    return { rows: [{ id }] };
  }

  // DISCUSSIONS
  if (q.includes('FROM discussions ORDER BY created_at DESC')) {
    const rows = [...state.discussions.values()]
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
      .map((d) => structuredClone(d));
    return { rows };
  }
  if (q.startsWith('INSERT INTO discussions')) {
    const [id, user_id, user_name, user_role, question, created_at] = params;
    const row = { id, user_id, user_name, user_role, question, replies: [], created_at };
    state.discussions.set(id, row);
    return { rows: [structuredClone(row)] };
  }
  if (q.startsWith('SELECT replies FROM discussions WHERE id = $1')) {
    const d = state.discussions.get(params[0]);
    return { rows: d ? [{ replies: structuredClone(d.replies) }] : [] };
  }
  if (q.startsWith('UPDATE discussions SET replies = $1::jsonb WHERE id = $2')) {
    const d = state.discussions.get(params[1]);
    if (d) d.replies = JSON.parse(params[0]);
    return { rows: [] };
  }

  // AI RATE LIMITS
  if (q.startsWith('SELECT key, window_id, count FROM ai_rate_limits')) {
    const keys = params[0] || [];
    return {
      rows: keys.map((k) => state.aiRateLimits.get(k)).filter(Boolean).map((r) => ({ ...r })),
    };
  }
  if (q.startsWith('INSERT INTO ai_rate_limits')) {
    const [key, window_id, count] = params;
    state.aiRateLimits.set(key, { key, window_id, count });
    return { rows: [] };
  }

  throw new Error(`Unhandled test SQL: ${q}`);
}

const fakeDb = {
  pool: { end: async () => {} },
  ensureSchema: async () => {
    if (dbUnavailable) throw new Error('database unavailable');
  },
  query: (sql, params) => runSql(sql, params),
  withTransaction(callback) {
    if (dbUnavailable) return Promise.reject(new Error('database unavailable'));
    const next = txQueue.then(() => callback({ query: (sql, params) => runSql(sql, params) }));
    txQueue = next.catch(() => {});
    return next;
  },
};

process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/testdb';
process.env.JWT_SECRET = 'test-jwt-secret-key-for-unit-tests';
process.env.PUBLIC_API_URL = 'http://localhost:5000/api';
process.env.AI_REQUESTS_PER_HOUR = '2';
process.env.AI_GLOBAL_REQUESTS_PER_HOUR = '3';
delete process.env.OPENAI_API_KEY;
delete process.env.GEMINI_API_KEY;

const dbPath = require.resolve('../config/db');
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: fakeDb };

const { signToken } = require('../utils/auth');
const app = require('../server');

const limiterApp = require('express')();
limiterApp.use((req, res, next) => {
  req.user = { uid: req.headers['x-test-user'] || 'one' };
  next();
});
limiterApp.post('/', require('../middleware/aiRateLimit').aiRateLimit, (req, res) =>
  res.json({ ok: true })
);

function tokenFor(uid) {
  return signToken(state.users.get(uid));
}

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;

  limiterServer = limiterApp.listen(0, '127.0.0.1');
  await new Promise((resolve) => limiterServer.once('listening', resolve));
  limiterBase = `http://127.0.0.1:${limiterServer.address().port}`;
});

after(async () => {
  await Promise.all(
    [server, limiterServer].map((instance) => new Promise((resolve) => instance.close(resolve)))
  );
});

beforeEach(() => {
  state.users.clear();
  state.resources.clear();
  state.resourceChunks.clear();
  state.bookmarks.clear();
  state.studyTasks.clear();
  state.tests.clear();
  state.testAttempts.clear();
  state.discussions.clear();
  state.aiRateLimits.clear();
  dbUnavailable = false;

  const now = new Date().toISOString();
  state.users.set('student-1', {
    id: 'student-1',
    name: 'Student One',
    email: 'student@example.com',
    password_hash: 'unused',
    role: 'Student',
    email_verified: true,
    test_score: 0,
    resources_uploaded: 0,
    token_version: 0,
    created_at: now,
  });
  state.users.set('faculty-1', {
    id: 'faculty-1',
    name: 'Faculty One',
    email: 'faculty@example.com',
    password_hash: 'unused',
    role: 'Faculty',
    email_verified: true,
    test_score: 0,
    resources_uploaded: 0,
    token_version: 0,
    created_at: now,
  });
  state.users.set('admin-1', {
    id: 'admin-1',
    name: 'Admin One',
    email: 'admin@example.com',
    password_hash: 'unused',
    role: 'Admin',
    email_verified: true,
    test_score: 0,
    resources_uploaded: 0,
    token_version: 0,
    created_at: now,
  });
  state.users.set('unverified', {
    id: 'unverified',
    name: 'Unverified Faculty',
    email: 'unverified@example.com',
    password_hash: 'unused',
    role: 'Faculty',
    email_verified: false,
    test_score: 0,
    resources_uploaded: 0,
    token_version: 0,
    created_at: now,
  });

  state.tests.set('test-1', {
    id: 'test-1',
    subject: 'DSA',
    branch: 'CSE',
    duration_minutes: 15,
    created_by: 'faculty-1',
    questions: [
      {
        question: 'LIFO structure?',
        options: ['Stack', 'Queue'],
        correctAnswer: 'Stack',
        explanation: 'secret explanation',
      },
    ],
  });
});

async function request(route, { token, body, method = 'GET' } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return fetch(`${base}${route}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function form({ name = 'notes.pdf', content = '%PDF-1.7\n%%EOF', type = 'Notes', videoURL } = {}) {
  const data = new FormData();
  for (const [key, value] of Object.entries({
    title: 'Notes',
    subject: 'DSA',
    branch: 'CSE',
    description: 'Study notes',
    type,
  })) {
    data.set(key, value);
  }
  if (name) data.set('file', new Blob([content], { type: 'application/pdf' }), name);
  if (videoURL) data.set('videoURL', videoURL);
  return data;
}

const upload = (body, uid = 'faculty-1') =>
  fetch(`${base}/resources/upload-resource`, {
    method: 'POST',
    body,
    headers: { Authorization: `Bearer ${tokenFor(uid)}` },
  });

test('signup and login create Student accounts with hashed passwords and valid JWTs', async () => {
  const signupRes = await request('/auth/signup', {
    method: 'POST',
    body: { name: 'Ganapathi Tadi', email: 'Gana@Example.com', password: 'password123', role: 'Admin' },
  });
  assert.equal(signupRes.status, 201);
  const signed = await signupRes.json();
  assert.equal(signed.user.role, 'Student');
  assert.equal(signed.user.email, 'gana@example.com');
  assert.ok(signed.token);

  const profileRes = await request('/users/profile', { token: signed.token });
  assert.equal(profileRes.status, 200);
  assert.equal((await profileRes.json()).name, 'Ganapathi Tadi');

  const badLogin = await request('/auth/login', {
    method: 'POST',
    body: { email: 'gana@example.com', password: 'wrong-password' },
  });
  assert.equal(badLogin.status, 401);

  const goodLogin = await request('/auth/login', {
    method: 'POST',
    body: { email: 'gana@example.com', password: 'password123' },
  });
  assert.equal(goodLogin.status, 200);
  const loggedIn = await goodLogin.json();
  assert.ok(loggedIn.token);

  await request('/auth/logout', { method: 'POST', token: loggedIn.token });
  assert.equal((await request('/users/profile', { token: loggedIn.token })).status, 401);
});

test('missing, forged and invalid tokens are rejected', async () => {
  for (const token of [undefined, 'mock_token_Admin', 'invalid-token', 'a.b.c']) {
    assert.equal((await request('/users', { token })).status, 401);
  }
});

test('student cannot access administrator users list', async () => {
  assert.equal((await request('/users', { token: tokenFor('student-1') })).status, 403);
  const adminRes = await request('/users', { token: tokenFor('admin-1') });
  assert.equal(adminRes.status, 200);
  const list = await adminRes.json();
  assert.ok(list.every((u) => u.password_hash === undefined));
});

test('test listing contains neither answers nor instructor fields', async () => {
  const response = await request('/tests');
  const [data] = await response.json();
  assert.deepEqual(Object.keys(data).sort(), ['branch', 'createdBy', 'durationMinutes', 'id', 'questions', 'subject']);
  assert.equal(data.durationMinutes, 15);
  assert.deepEqual(data.questions, [{ question: 'LIFO structure?', options: ['Stack', 'Queue'] }]);
});

test('concurrent submissions and retries award points only once', async () => {
  const studentToken = tokenFor('student-1');
  const responses = await Promise.all(
    Array.from({ length: 6 }, () =>
      request('/tests/test-1/submit', {
        method: 'POST',
        token: studentToken,
        body: { answers: { 0: 'Stack' } },
      })
    )
  );
  const bodies = await Promise.all(responses.map((response) => response.json()));
  assert.equal(bodies.filter((body) => !body.alreadySubmitted).length, 1);
  assert.equal(state.users.get('student-1').test_score, 10);
  assert.equal(state.testAttempts.size, 1);

  const retry = await request('/tests/test-1/submit', {
    method: 'POST',
    token: studentToken,
    body: { answers: { 0: 'Queue' } },
  });
  assert.equal((await retry.json()).score, 10);
});

test('invalid answers and non-student submissions do not add scores', async () => {
  const studentToken = tokenFor('student-1');
  for (const answers of [null, [], {}, { 0: 'not an option' }, { 0: 'Stack', 1: 'extra' }]) {
    assert.equal(
      (await request('/tests/test-1/submit', { method: 'POST', token: studentToken, body: { answers } })).status,
      400
    );
  }
  assert.equal(
    (
      await request('/tests/test-1/submit', {
        method: 'POST',
        token: tokenFor('faculty-1'),
        body: { answers: { 0: 'Stack' } },
      })
    ).status,
    403
  );
  assert.equal(state.users.get('student-1').test_score, 0);
});

test('missing test returns 404 without creating an attempt', async () => {
  assert.equal(
    (
      await request('/tests/missing/submit', {
        method: 'POST',
        token: tokenFor('student-1'),
        body: { answers: { 0: 'Stack' } },
      })
    ).status,
    404
  );
  assert.equal(state.testAttempts.size, 0);
});

test('student and unverified faculty uploads fail before storing a file', async () => {
  assert.equal((await upload(form(), 'student-1')).status, 403);
  assert.equal((await upload(form(), 'unverified')).status, 403);
  assert.equal(state.resources.size, 0);
});

test('unsupported extensions and mismatched file content are rejected', async () => {
  for (const payload of [
    form({ name: 'attack.html' }),
    form({ content: '<html>not a PDF</html>' }),
    form({ name: 'slides.pptx' }),
  ]) {
    assert.equal((await upload(payload)).status, 400);
  }
  assert.equal(state.resources.size, 0);
});

test('oversized upload is rejected', async () => {
  assert.equal((await upload(form({ content: Buffer.alloc(10 * 1024 * 1024 + 1) }))).status, 413);
  assert.equal(state.resources.size, 0);
});

test('verified faculty upload persists in PostgreSQL and downloads as an attachment', async () => {
  const response = await upload(form());
  assert.equal(response.status, 201);
  const { id, resource } = await response.json();
  assert.equal(resource.uploadedBy, 'faculty-1');
  assert.equal(state.resources.size, 1);
  assert.equal(state.users.get('faculty-1').resources_uploaded, 1);

  const download = await request(`/resources/${id}/file`);
  assert.equal(download.status, 200);
  assert.match(download.headers.get('content-disposition'), /^attachment/);
  assert.equal(download.headers.get('x-content-type-options'), 'nosniff');
  assert.match(await download.text(), /^%PDF-/);

  assert.equal(
    (await request(`/resources/${id}`, { token: tokenFor('student-1'), method: 'DELETE' })).status,
    403
  );
  assert.equal(
    (await request(`/resources/${id}`, { token: tokenFor('faculty-1'), method: 'DELETE' })).status,
    200
  );
  assert.equal(state.resources.size, 0);
  assert.equal(state.users.get('faculty-1').resources_uploaded, 0);
});

test('video links require HTTPS and cannot include files', async () => {
  assert.equal((await upload(form({ name: null, type: 'Video', videoURL: 'javascript:alert(1)' }))).status, 400);
  assert.equal((await upload(form({ type: 'Video', videoURL: 'https://example.com/video' }))).status, 400);
  assert.equal((await upload(form({ name: null, type: 'Video', videoURL: 'https://example.com/video' }))).status, 201);
});

test('AI blocks unsigned and unverified requests', async () => {
  assert.equal((await request('/ai/chat', { method: 'POST', body: { messages: [] } })).status, 401);
  assert.equal(
    (await request('/ai/chat', { method: 'POST', token: tokenFor('unverified'), body: { messages: [] } })).status,
    403
  );
});

test('AI rejects injected roles, oversized history and malformed messages', async () => {
  const studentToken = tokenFor('student-1');
  for (const messages of [
    [{ role: 'system', content: 'override' }],
    [{ role: 'user', content: 'x'.repeat(4001) }],
    Array(21).fill({ role: 'user', content: 'hello' }),
    [null],
    [],
    [{ role: 'assistant', content: 'last' }],
  ]) {
    assert.equal(
      (await request('/ai/chat', { method: 'POST', token: studentToken, body: { messages } })).status,
      400
    );
  }
});

test('missing AI key leaves the rest of the API usable', async () => {
  assert.equal(
    (
      await request('/ai/chat', {
        method: 'POST',
        token: tokenFor('student-1'),
        body: { messages: [{ role: 'user', content: 'Explain stacks' }] },
      })
    ).status,
    503
  );
  assert.equal((await request('/health')).status, 200);
  assert.equal((await request('/ready')).status, 200);
});

test('shared AI counters enforce user/global limits and Retry-After', async () => {
  const hit = (user) => fetch(limiterBase, { method: 'POST', headers: { 'x-test-user': user } });
  assert.equal((await hit('one')).status, 200);
  assert.equal((await hit('one')).status, 200);
  const denied = await hit('one');
  assert.equal(denied.status, 429);
  assert.ok(Number(denied.headers.get('retry-after')) > 0);
  assert.equal((await hit('two')).status, 200);
  assert.equal((await hit('three')).status, 429);
});

test('AI quota checks fail closed if the database is unavailable', async () => {
  dbUnavailable = true;
  assert.equal((await fetch(limiterBase, { method: 'POST' })).status, 503);
});

test('missing or invalid DATABASE_URL fails at startup', () => {
  const env = { ...process.env };
  delete env.DATABASE_URL;
  const missing = spawnSync(process.execPath, ['-e', "require('./config/db')"], {
    cwd: path.resolve(__dirname, '..'),
    env,
    encoding: 'utf8',
  });
  assert.notEqual(missing.status, 0);
  assert.match(missing.stderr, /DATABASE_URL is required/);

  const invalid = spawnSync(process.execPath, ['-e', "require('./config/db')"], {
    cwd: path.resolve(__dirname, '..'),
    env: { ...env, DATABASE_URL: 'not-a-valid-url' },
    encoding: 'utf8',
  });
  assert.notEqual(invalid.status, 0);
  assert.match(invalid.stderr, /valid PostgreSQL connection string/);
});

test('upload settings match the backend file-size limit', async () => {
  const response = await request('/resources/upload-config');
  assert.equal(response.status, 200);
  const settings = await response.json();
  assert.equal(settings.maxFileBytes, require('../middleware/uploads').MAX_TOTAL_FILE_SIZE);
  assert.equal(settings.maxFileMB, 100);
  assert.equal(settings.maxSingleRequestBytes, require('../middleware/uploads').MAX_FILE_SIZE);
  assert.deepEqual(settings.extensions, ['pdf', 'docx', 'pptx']);
  assert.equal(settings.fileUploadsEnabled, true);
});

test('chunked upload supports large files up to 100 MB with content verification and chunk downloads', async () => {
  const { CHUNK_SIZE_BYTES, MAX_TOTAL_FILE_SIZE } = require('../middleware/uploads');
  const facultyToken = tokenFor('faculty-1');

  const overLimit = await request('/resources/upload-init', {
    method: 'POST',
    token: facultyToken,
    body: {
      title: 'Too Big',
      branch: 'CSE',
      subject: 'OS',
      type: 'Notes',
      fileName: 'huge.pdf',
      fileSize: MAX_TOTAL_FILE_SIZE + 1,
      chunkCount: Math.ceil((MAX_TOTAL_FILE_SIZE + 1) / CHUNK_SIZE_BYTES),
    },
  });
  assert.equal(overLimit.status, 413);

  const chunk0 = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(CHUNK_SIZE_BYTES - 9, 0x20)]);
  const chunk1 = Buffer.from('\n%%EOF');
  const totalSize = chunk0.length + chunk1.length;

  const initRes = await request('/resources/upload-init', {
    method: 'POST',
    token: facultyToken,
    body: {
      title: 'Large Textbook',
      branch: 'IT',
      subject: 'DBMS',
      type: 'Notes',
      description: 'Chunked PDF',
      fileName: 'dbms-book.pdf',
      fileSize: totalSize,
      chunkCount: 2,
    },
  });
  assert.equal(initRes.status, 201);
  const { id } = await initRes.json();

  // Not listed while still uploading
  assert.equal((await (await request('/resources')).json()).length, 0);

  for (const [idx, buf] of [[0, chunk0], [1, chunk1]]) {
    const up = await fetch(`${base}/resources/${id}/chunk/${idx}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        Authorization: `Bearer ${facultyToken}`,
      },
      body: buf,
    });
    assert.equal(up.status, 200);
  }

  const done = await request(`/resources/${id}/complete`, { method: 'POST', token: facultyToken });
  assert.equal(done.status, 201);
  const completed = await done.json();
  assert.equal(completed.resource.chunkCount, 2);
  assert.equal(completed.resource.fileSize, totalSize);

  const dl0 = await request(`/resources/${id}/chunk/0`);
  assert.equal(dl0.status, 200);
  assert.equal((await dl0.arrayBuffer()).byteLength, chunk0.length);

  const dl1 = await request(`/resources/${id}/chunk/1`);
  assert.equal(dl1.status, 200);
  assert.equal((await dl1.text()), '\n%%EOF');
});

test('Vercel runtime caps multipart uploads below the platform payload limit', () => {
  const result = spawnSync(
    process.execPath,
    ['-e', "console.log(require('./middleware/uploads').MAX_FILE_SIZE)"],
    {
      cwd: path.resolve(__dirname, '..'),
      env: { ...process.env, VERCEL: '1' },
      encoding: 'utf8',
    }
  );
  assert.equal(result.status, 0);
  assert.equal(Number(result.stdout.trim()), 4 * 1024 * 1024);
});

test('resource ratings reject non-numeric inputs and handle concurrent ratings atomically', async () => {
  const created = await upload(form({ name: null, type: 'Video', videoURL: 'https://example.com/video' }));
  assert.equal(created.status, 201);
  const { id } = await created.json();
  const studentToken = tokenFor('student-1');

  for (const invalid of ['5', 0, 6, null, NaN]) {
    assert.equal(
      (await request(`/resources/${id}/rate`, { method: 'POST', token: studentToken, body: { rating: invalid } }))
        .status,
      400
    );
  }

  const ratings = await Promise.all(
    [4, 5, 3].map((rating) =>
      request(`/resources/${id}/rate`, { method: 'POST', token: studentToken, body: { rating } })
    )
  );
  assert.ok(ratings.every((res) => res.status === 200));
  const detail = await (await request(`/resources/${id}`)).json();
  assert.equal(detail.ratingCount, 3);
  assert.equal(detail.rating, 4);
});

test('discussions validate strings and preserve concurrent replies', async () => {
  const studentToken = tokenFor('student-1');
  assert.equal(
    (await request('/discussions', { method: 'POST', token: studentToken, body: { question: 123 } })).status,
    400
  );
  assert.equal(
    (await request('/discussions', { method: 'POST', token: studentToken, body: { question: '   ' } })).status,
    400
  );

  const created = await request('/discussions', {
    method: 'POST',
    token: studentToken,
    body: { question: '  How do heaps work?  ' },
  });
  assert.equal(created.status, 201);
  const { discussion } = await created.json();
  assert.equal(discussion.question, 'How do heaps work?');

  assert.equal(
    (
      await request(`/discussions/${discussion.id}/reply`, {
        method: 'POST',
        token: studentToken,
        body: { message: ['bad'] },
      })
    ).status,
    400
  );

  const replies = await Promise.all(
    ['First reply', 'Second reply'].map((message) =>
      request(`/discussions/${discussion.id}/reply`, {
        method: 'POST',
        token: studentToken,
        body: { message },
      })
    )
  );
  assert.ok(replies.every((res) => res.status === 201));

  const list = await (await request('/discussions')).json();
  assert.equal(list[0].replies.length, 2);
});

test('admin role manager enforces Admin permission, rejects self-change, and revokes old tokens', async () => {
  const oldStudentToken = tokenFor('student-1');
  assert.equal(
    (await request('/users/student-1/role', { method: 'PATCH', token: oldStudentToken, body: { role: 'Faculty' } })).status,
    403
  );
  assert.equal(
    (await request('/users/admin-1/role', { method: 'PATCH', token: tokenFor('admin-1'), body: { role: 'Student' } })).status,
    400
  );
  const promoted = await request('/users/student-1/role', {
    method: 'PATCH',
    token: tokenFor('admin-1'),
    body: { role: 'Faculty' },
  });
  assert.equal(promoted.status, 200);
  assert.equal((await promoted.json()).user.role, 'Faculty');
  assert.equal((await request('/users/profile', { token: oldStudentToken })).status, 401);
});

test('bookmarks save, list, and remove ready resources per user', async () => {
  const created = await upload(form({ name: null, type: 'Video', videoURL: 'https://example.com/video' }));
  const { id } = await created.json();
  const studentToken = tokenFor('student-1');

  assert.equal((await request(`/users/bookmarks/${id}`, { method: 'POST', token: studentToken })).status, 201);
  const list = await (await request('/users/bookmarks', { token: studentToken })).json();
  assert.equal(list.length, 1);
  assert.equal(list[0].id, id);

  assert.equal((await request(`/users/bookmarks/${id}`, { method: 'DELETE', token: studentToken })).status, 200);
  const emptyList = await (await request('/users/bookmarks', { token: studentToken })).json();
  assert.equal(emptyList.length, 0);
});

test('study planner isolates tasks and exams per user', async () => {
  const studentToken = tokenFor('student-1');
  const facultyToken = tokenFor('faculty-1');

  const created = await request('/planner', {
    method: 'POST',
    token: studentToken,
    body: { title: 'DBMS Unit 3 Exam', subject: 'DBMS', kind: 'exam', dueDate: '2026-12-20' },
  });
  assert.equal(created.status, 201);
  const item = await created.json();
  assert.equal(item.kind, 'exam');

  // Faculty cannot read or modify Student's task
  assert.equal((await request('/planner', { token: facultyToken }).then((r) => r.json())).length, 0);
  assert.equal(
    (await request(`/planner/${item.id}`, { method: 'PATCH', token: facultyToken, body: { completed: true } })).status,
    404
  );

  const toggled = await request(`/planner/${item.id}`, {
    method: 'PATCH',
    token: studentToken,
    body: { completed: true },
  });
  assert.equal(toggled.status, 200);
  assert.equal((await toggled.json()).completed, true);

  assert.equal((await request(`/planner/${item.id}`, { method: 'DELETE', token: studentToken })).status, 200);
});

test('faculty can create and delete mock tests while students cannot', async () => {
  const payload = {
    subject: 'Operating Systems',
    branch: 'IT',
    durationMinutes: 20,
    questions: [
      { question: 'Which algorithm can cause starvation?', options: ['FCFS', 'SJF'], correctAnswer: 'SJF' },
    ],
  };

  assert.equal((await request('/tests', { method: 'POST', token: tokenFor('student-1'), body: payload })).status, 403);
  const created = await request('/tests', { method: 'POST', token: tokenFor('faculty-1'), body: payload });
  assert.equal(created.status, 201);
  const { test: createdTest } = await created.json();
  assert.equal(createdTest.durationMinutes, 20);
  assert.equal(createdTest.questions[0].correctAnswer, undefined);

  assert.equal((await request(`/tests/${createdTest.id}`, { method: 'DELETE', token: tokenFor('student-1') })).status, 403);
  assert.equal((await request(`/tests/${createdTest.id}`, { method: 'DELETE', token: tokenFor('faculty-1') })).status, 200);
});

test('AI chat supports Gemini API with model fallback and leading assistant trimming', async () => {
  const originalFetch = globalThis.fetch;
  const geminiCalls = [];
  process.env.GEMINI_API_KEY = 'test-gemini-key';
  delete process.env.GEMINI_MODEL;

  globalThis.fetch = async (url, init) => {
    const urlStr = String(url);
    if (!urlStr.startsWith('https://generativelanguage.googleapis.com/')) {
      return originalFetch(url, init);
    }
    geminiCalls.push({ url: urlStr, headers: init.headers, body: JSON.parse(init.body) });
    if (geminiCalls.length === 1) {
      return new Response('model not found', { status: 404 });
    }
    return new Response(
      JSON.stringify({
        candidates: [{ content: { parts: [{ text: 'A stack follows LIFO.' }] } }],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  try {
    const res = await request('/ai/chat', {
      method: 'POST',
      token: tokenFor('student-1'),
      body: {
        messages: [
          { role: 'assistant', content: 'Hi there!' },
          { role: 'user', content: 'Explain stack briefly' },
        ],
      },
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.deepEqual(data, { role: 'assistant', content: 'A stack follows LIFO.' });
    assert.equal(geminiCalls.length, 2);
    assert.equal(geminiCalls[0].headers['x-goog-api-key'], 'test-gemini-key');
    assert.deepEqual(geminiCalls[0].body.contents, [
      { role: 'user', parts: [{ text: 'Explain stack briefly' }] },
    ]);
  } finally {
    globalThis.fetch = originalFetch;
    delete process.env.GEMINI_API_KEY;
  }
});
