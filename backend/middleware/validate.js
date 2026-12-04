import mongoose from 'mongoose';
import { badRequest } from '../utils/httpError.js';

/** Validate zod schema against req.body and replace it with the parsed value. */
export const validateBody = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body ?? {});
  if (!result.success) {
    const msg = result.error.issues.map((i) => i.message).join(', ');
    return next(badRequest(msg));
  }
  req.body = result.data;
  next();
};

/** Reject malformed ObjectIds in route params with a 400 before touching the DB. */
export const validateObjectIds = (...names) => (req, res, next) => {
  for (const name of names) {
    const value = req.params[name];
    if (value !== undefined && !mongoose.isValidObjectId(value)) {
      return next(badRequest(`Invalid ${name}`));
    }
  }
  next();
};
