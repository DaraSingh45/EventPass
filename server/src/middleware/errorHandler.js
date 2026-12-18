const { env } = require('../config/env');

// Unknown route -> 404 JSON instead of Express's default HTML page.
function notFound(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
}

// Central error handler: every error in the app ends up here and is turned
// into a consistent JSON shape: { message, ...extra }.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = err.statusCode || 500;
  let message = err.message;
  const extra = err.extra || {};

  if (err.code === 11000) {
    // Unique index violation (e.g. duplicate email)
    status = 409;
    const field = Object.keys(err.keyValue || {})[0];
    message = field === 'email' ? 'This email is already registered' : 'This record already exists';
  } else if (err.name === 'ValidationError') {
    status = 400;
    message = Object.values(err.errors)[0].message;
  } else if (err.name === 'CastError') {
    status = 400;
    message = 'Invalid ID';
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Request body is not valid JSON';
  }

  if (status >= 500) {
    console.error(err);
    if (env.nodeEnv === 'production') message = 'Something went wrong on the server';
  }

  res.status(status).json({ message, ...extra });
}

module.exports = { notFound, errorHandler };
