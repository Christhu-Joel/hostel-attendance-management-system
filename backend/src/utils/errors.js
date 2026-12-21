class AppError extends Error {
  constructor(message, statusCode = 400, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;
  }
}

/**
 * Wraps async route handlers to forward rejections to Express error middleware.
 */
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Express centralized error handler returning safe, consistent JSON responses.
 */
function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof AppError) {
    const payload = { success: false, message: err.message };
    if (err.details) payload.details = err.details;
    return res.status(err.statusCode).json(payload);
  }

  if (err && err.code === '23505') {
    return res.status(409).json({
      success: false,
      message: 'A record with the same unique identifier already exists.'
    });
  }

  if (err && err.code === '23503') {
    return res.status(409).json({
      success: false,
      message: 'Operation blocked because historical records reference this item.'
    });
  }

  if (err && err.code === '23514') {
    return res.status(400).json({
      success: false,
      message: 'The submitted value violates a database validation rule.'
    });
  }

  console.error('Unhandled API error:', err);
  return res.status(500).json({
    success: false,
    message: 'An unexpected server error occurred. Please try again later.'
  });
}

module.exports = {
  AppError,
  asyncHandler,
  errorHandler
};
