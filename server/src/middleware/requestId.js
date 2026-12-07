import crypto from 'node:crypto';

export function requestIdMiddleware(req, res, next) {
  const id = req.headers['x-request-id'] || `req_${crypto.randomUUID()}`;
  res.locals.requestId = id;
  res.setHeader('X-Request-Id', id);
  next();
}
