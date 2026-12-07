export class AppError extends Error {
  constructor(statusCode, code, message, details = []) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
  }
}

export function asyncHandler(fn) {
  return function wrapped(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function sendSuccess(res, statusCode, data, meta = {}) {
  const payload = {
    success: true,
    data,
    meta: {
      requestId: res.locals.requestId,
      ...meta,
    },
  };
  return res.status(statusCode).json(payload);
}
