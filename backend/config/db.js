const { Pool } = require('pg');

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL is required. See backend/.env.example.');
}

let parsedUrl;
try {
  parsedUrl = new URL(connectionString);
} catch {
  throw new Error('DATABASE_URL must be a valid PostgreSQL connection string.');
}

const isLocalHost = ['localhost', '127.0.0.1', '::1'].includes(parsedUrl.hostname);
const sslExplicitlyDisabled = parsedUrl.searchParams.get('sslmode') === 'disable';
const useSsl = !sslExplicitlyDisabled && (!isLocalHost || parsedUrl.searchParams.get('sslmode') === 'require');

const pool = new Pool({
  connectionString,
  ssl: useSsl ? { rejectUnauthorized: false } : false,
  max: 5,
});

let schemaReadyPromise = null;

async function ensureSchema() {
  if (!schemaReadyPromise) {
    schemaReadyPromise = pool
      .query(`
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          email TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          role TEXT NOT NULL DEFAULT 'Student',
          email_verified BOOLEAN NOT NULL DEFAULT TRUE,
          test_score INTEGER NOT NULL DEFAULT 0,
          resources_uploaded INTEGER NOT NULL DEFAULT 0,
          token_version INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS resources (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          branch TEXT NOT NULL,
          subject TEXT NOT NULL,
          type TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          video_url TEXT,
          file_name TEXT,
          mime_type TEXT,
          file_data BYTEA,
          file_size BIGINT NOT NULL DEFAULT 0,
          chunk_count INTEGER NOT NULL DEFAULT 0,
          status TEXT NOT NULL DEFAULT 'ready',
          uploaded_by TEXT REFERENCES users(id) ON DELETE SET NULL,
          rating DOUBLE PRECISION NOT NULL DEFAULT 0,
          rating_count INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        ALTER TABLE resources ADD COLUMN IF NOT EXISTS file_size BIGINT NOT NULL DEFAULT 0;
        ALTER TABLE resources ADD COLUMN IF NOT EXISTS chunk_count INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE resources ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'ready';

        CREATE TABLE IF NOT EXISTS resource_chunks (
          resource_id TEXT NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
          chunk_index INTEGER NOT NULL,
          data BYTEA NOT NULL,
          PRIMARY KEY (resource_id, chunk_index)
        );

        CREATE TABLE IF NOT EXISTS tests (
          id TEXT PRIMARY KEY,
          subject TEXT NOT NULL,
          branch TEXT NOT NULL,
          duration_minutes INTEGER NOT NULL DEFAULT 10,
          created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
          questions JSONB NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        ALTER TABLE tests ADD COLUMN IF NOT EXISTS duration_minutes INTEGER NOT NULL DEFAULT 10;
        ALTER TABLE tests ADD COLUMN IF NOT EXISTS created_by TEXT REFERENCES users(id) ON DELETE SET NULL;

        CREATE TABLE IF NOT EXISTS bookmarks (
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          resource_id TEXT NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          PRIMARY KEY (user_id, resource_id)
        );

        CREATE TABLE IF NOT EXISTS study_tasks (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          subject TEXT NOT NULL DEFAULT '',
          kind TEXT NOT NULL DEFAULT 'task',
          due_date TEXT,
          completed BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS test_attempts (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          test_id TEXT NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
          result JSONB NOT NULL,
          submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS discussions (
          id TEXT PRIMARY KEY,
          user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
          user_name TEXT NOT NULL,
          user_role TEXT NOT NULL,
          question TEXT NOT NULL,
          replies JSONB NOT NULL DEFAULT '[]'::jsonb,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS ai_rate_limits (
          key TEXT PRIMARY KEY,
          window_id BIGINT NOT NULL,
          count INTEGER NOT NULL DEFAULT 0
        );
      `)
      .catch((error) => {
        schemaReadyPromise = null;
        throw error;
      });
  }
  return schemaReadyPromise;
}

async function query(text, params = []) {
  await ensureSchema();
  return pool.query(text, params);
}

async function withTransaction(callback) {
  await ensureSchema();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

module.exports = {
  pool,
  query,
  withTransaction,
  ensureSchema,
};
