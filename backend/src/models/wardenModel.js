const { pool } = require('../config/db');

async function findByEmail(email) {
  const [rows] = await pool.query(
    `SELECT id, name, email, password_hash, token_version, reset_token_hash, reset_token_expires_at
     FROM wardens
     WHERE email = ?
     LIMIT 1`,
    [email]
  );
  return rows[0] || null;
}

async function findSafeById(id) {
  const [rows] = await pool.query(
    `SELECT id, name, email, created_at, updated_at
     FROM wardens
     WHERE id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function incrementTokenVersion(id) {
  await pool.query(
    'UPDATE wardens SET token_version = token_version + 1 WHERE id = ?',
    [id]
  );
}

async function saveResetToken(id, tokenHash, expiresAt) {
  await pool.query(
    `UPDATE wardens
     SET reset_token_hash = ?, reset_token_expires_at = ?
     WHERE id = ?`,
    [tokenHash, expiresAt, id]
  );
}

async function findByResetTokenHash(tokenHash) {
  const [rows] = await pool.query(
    `SELECT id, name, email, reset_token_expires_at
     FROM wardens
     WHERE reset_token_hash = ?
       AND reset_token_expires_at IS NOT NULL
       AND reset_token_expires_at > NOW()
     LIMIT 1`,
    [tokenHash]
  );
  return rows[0] || null;
}

async function updatePasswordAndClearReset(id, passwordHash) {
  await pool.query(
    `UPDATE wardens
     SET password_hash = ?,
         token_version = token_version + 1,
         reset_token_hash = NULL,
         reset_token_expires_at = NULL
     WHERE id = ?`,
    [passwordHash, id]
  );
}

module.exports = {
  findByEmail,
  findSafeById,
  incrementTokenVersion,
  saveResetToken,
  findByResetTokenHash,
  updatePasswordAndClearReset
};
