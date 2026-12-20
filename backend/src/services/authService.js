const crypto = require('crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const wardenModel = require('../models/wardenModel');
const { AppError } = require('../utils/errors');
const {
  requireFields,
  validateEmail,
  validatePasswordStrength,
  sanitizeText
} = require('../utils/validators');

function signWardenToken(warden) {
  return jwt.sign(
    {
      sub: warden.id,
      email: warden.email,
      name: warden.name,
      role: 'WARDEN',
      tokenVersion: warden.token_version
    },
    process.env.AUTH_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
  );
}

async function login({ email, password }) {
  requireFields({ email, password }, ['email', 'password']);
  const cleanEmail = validateEmail(email);

  const warden = await wardenModel.findByEmail(cleanEmail);
  if (!warden) {
    throw new AppError('Invalid email or password.', 401);
  }

  const isMatch = await bcrypt.compare(password, warden.password_hash);
  if (!isMatch) {
    throw new AppError('Invalid email or password.', 401);
  }

  const token = signWardenToken(warden);
  return {
    token,
    warden: {
      id: warden.id,
      name: warden.name,
      email: warden.email,
      role: 'WARDEN'
    }
  };
}

async function getProfile(wardenId) {
  const warden = await wardenModel.findSafeById(wardenId);
  if (!warden) {
    throw new AppError('Warden account not found.', 404);
  }
  return {
    ...warden,
    role: 'WARDEN'
  };
}

async function logout(wardenId) {
  await wardenModel.incrementTokenVersion(wardenId);
}

async function changePassword(wardenId, { currentPassword, newPassword }) {
  requireFields({ currentPassword, newPassword }, ['currentPassword', 'newPassword']);
  validatePasswordStrength(newPassword);

  const safeWarden = await wardenModel.findSafeById(wardenId);
  if (!safeWarden) {
    throw new AppError('Warden account not found.', 404);
  }

  const fullWarden = await wardenModel.findByEmail(safeWarden.email);
  const isCurrentValid = await bcrypt.compare(currentPassword, fullWarden.password_hash);
  if (!isCurrentValid) {
    throw new AppError('Current password is incorrect.', 400);
  }

  const isSame = await bcrypt.compare(newPassword, fullWarden.password_hash);
  if (isSame) {
    throw new AppError('New password must be different from the current password.', 400);
  }

  const newHash = await bcrypt.hash(newPassword, 12);
  await wardenModel.updatePasswordAndClearReset(wardenId, newHash);

  const refreshed = await wardenModel.findByEmail(safeWarden.email);
  const token = signWardenToken(refreshed);

  return { token };
}

async function forgotPassword({ email }) {
  requireFields({ email }, ['email']);
  const cleanEmail = validateEmail(email);
  const warden = await wardenModel.findByEmail(cleanEmail);

  const response = {
    message:
      'If an account matches that email, a password reset token has been generated (valid for 15 minutes).'
  };

  if (warden) {
    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await wardenModel.saveResetToken(warden.id, tokenHash, expiresAt);

    console.info(`[Password Reset] Reset token generated for ${warden.email}: ${rawToken}`);
    if (process.env.NODE_ENV !== 'production') {
      response.devResetToken = rawToken;
    }
  }

  return response;
}

async function resetPassword({ token, newPassword }) {
  requireFields({ token, newPassword }, ['token', 'newPassword']);
  const cleanToken = sanitizeText(token);
  validatePasswordStrength(newPassword);

  const tokenHash = crypto.createHash('sha256').update(cleanToken).digest('hex');
  const warden = await wardenModel.findByResetTokenHash(tokenHash);
  if (!warden) {
    throw new AppError('Invalid or expired password reset token.', 400);
  }

  const newHash = await bcrypt.hash(newPassword, 12);
  await wardenModel.updatePasswordAndClearReset(warden.id, newHash);
}

module.exports = {
  login,
  getProfile,
  logout,
  changePassword,
  forgotPassword,
  resetPassword
};
