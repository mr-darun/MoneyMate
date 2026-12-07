import mongoose from 'mongoose';
import { z } from 'zod';
import { AppError } from '../utils/http.js';

export const objectIdSchema = z
  .string()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), 'Invalid ObjectId');

export function validate(schemas = {}) {
  return (req, res, next) => {
    try {
      if (schemas.params) {
        req.params = schemas.params.parse(req.params);
      }
      if (schemas.query) {
        req.query = schemas.query.parse(req.query);
      }
      if (schemas.body) {
        req.body = schemas.body.parse(req.body);
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function sanitizeNoSqlKeys(req, res, next) {
  const hasBadKey = (obj) => {
    if (!obj || typeof obj !== 'object') return false;
    if (Array.isArray(obj)) return obj.some(hasBadKey);
    for (const [k, v] of Object.entries(obj)) {
      if (k.startsWith('$') || k.includes('.')) return true;
      if (hasBadKey(v)) return true;
    }
    return false;
  };

  if (hasBadKey(req.body) || hasBadKey(req.query) || hasBadKey(req.params)) {
    return next(new AppError(400, 'INVALID_INPUT', 'Prohibited operator key in request'));
  }
  return next();
}
