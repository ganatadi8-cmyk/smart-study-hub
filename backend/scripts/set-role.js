require('dotenv').config();
const { query, pool } = require('../config/db');

const [identifier, role] = process.argv.slice(2);
if (!identifier || !['Student', 'Faculty', 'Admin'].includes(role)) {
  console.error('Usage: npm run set-role -- <email-or-user-id> Student|Faculty|Admin');
  process.exitCode = 1;
  pool.end();
} else {
  (async () => {
    const result = await query(
      `UPDATE users
       SET role = $1, token_version = token_version + 1
       WHERE id = $2 OR LOWER(email) = LOWER($2)
       RETURNING id, email, role`,
      [role, identifier]
    );
    if (result.rows.length === 0) {
      throw new Error(`No user found for "${identifier}".`);
    }
    const updated = result.rows[0];
    console.log(`Updated ${updated.email} (${updated.id}) to ${updated.role}. Existing sessions revoked.`);
  })()
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
