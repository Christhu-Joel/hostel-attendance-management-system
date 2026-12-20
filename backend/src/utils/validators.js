const { AppError } = require('./errors');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const PHONE_REGEX = /^[0-9+\-\s()]{7,20}$/;

function sanitizeText(value) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/\s+/g, ' ');
}

function requireFields(body, fields) {
  const missing = [];
  for (const field of fields) {
    const val = body[field];
    if (val === undefined || val === null || String(val).trim() === '') {
      missing.push(field);
    }
  }
  if (missing.length > 0) {
    throw new AppError(`Missing required fields: ${missing.join(', ')}`, 400);
  }
}

function validateEmail(email) {
  const cleaned = sanitizeText(email).toLowerCase();
  if (!EMAIL_REGEX.test(cleaned)) {
    throw new AppError('Please provide a valid email address.', 400);
  }
  return cleaned;
}

function validatePasswordStrength(password) {
  if (typeof password !== 'string' || password.length < 8) {
    throw new AppError('Password must be at least 8 characters long.', 400);
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
    throw new AppError(
      'Password must include at least one uppercase letter, one lowercase letter, and one digit.',
      400
    );
  }
  return password;
}

function validateDate(value, label = 'date') {
  const cleaned = sanitizeText(value);
  if (!DATE_REGEX.test(cleaned)) {
    throw new AppError(`Invalid ${label}. Expected YYYY-MM-DD format.`, 400);
  }
  const parsed = new Date(`${cleaned}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== cleaned) {
    throw new AppError(`Invalid calendar ${label}.`, 400);
  }
  return cleaned;
}

function validatePositiveInt(value, label = 'ID') {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw new AppError(`Invalid ${label}. Must be a positive integer.`, 400);
  }
  return num;
}

function validatePhone(value, label = 'phone number') {
  const cleaned = sanitizeText(value);
  if (!PHONE_REGEX.test(cleaned)) {
    throw new AppError(`Invalid ${label}.`, 400);
  }
  return cleaned;
}

function validateEnum(value, allowed, label = 'value') {
  const cleaned = sanitizeText(value).toUpperCase();
  if (!allowed.includes(cleaned)) {
    throw new AppError(`Invalid ${label}. Allowed values: ${allowed.join(', ')}.`, 400);
  }
  return cleaned;
}

module.exports = {
  sanitizeText,
  requireFields,
  validateEmail,
  validatePasswordStrength,
  validateDate,
  validatePositiveInt,
  validatePhone,
  validateEnum
};
