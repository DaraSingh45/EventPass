// An error that carries an HTTP status code, so controllers can simply
// `throw new AppError('Event not found', 404)`.
// `extra` is merged into the JSON response (e.g. { reason: 'ALREADY_CHECKED_IN' }).
class AppError extends Error {
  constructor(message, statusCode = 500, extra = {}) {
    super(message);
    this.statusCode = statusCode;
    this.extra = extra;
  }
}

module.exports = AppError;
