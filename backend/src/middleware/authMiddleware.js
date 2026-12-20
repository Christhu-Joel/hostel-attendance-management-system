const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const { AppError, asyncHandler } = require('../utils/errors');

/**
 * Verifies the Bearer JWT token and ensures the single WARDEN account
 * exists and has a matching token_version (enforcing logout invalidation).
 */
const authenticateWarden = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError('Authentication required. Please log in.', 401);
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AppError('Authentication token is missing.', 401);
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.AUTH_SECRET);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new AppError('Session expired. Please log in again.', 401);
    }
    throw new AppError('Invalid authentication token.', 401);
  }

  if (decoded.role !== 'WARDEN' || !decoded.sub) {
    throw new AppError('Unauthorized access.', 403);
  }

  const [rows] = await pool.query(
    'SELECT id, name, email, token_version FROM wardens WHERE id = ? LIMIT 1',
    [decoded.sub]
  );

  if (rows.length === 0) {
    throw new AppError('Warden account no longer exists.', 401);
  }

  const warden = rows[0];
  if (warden.token_version !== decoded.tokenVersion) {
    throw new AppError('Session has been invalidated. Please log in again.', 401);
  }

  req.warden = {
    id: warden.id,
    name: warden.name,
    email: warden.email,
    role: 'WARDEN'
  };
  next();
});

module.exports = { authenticateWarden };
