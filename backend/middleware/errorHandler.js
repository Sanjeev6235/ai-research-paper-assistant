import multer from 'multer';
import { env } from '../config/env.js';

export const notFound = (req, res) => {
  res.status(404).json({ error: 'Route not found' });
};

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    // Streaming response already started (SSE) — just terminate it.
    return res.end();
  }

  if (err instanceof multer.MulterError) {
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    const msg = err.code === 'LIMIT_FILE_SIZE'
      ? `File too large (max ${Math.round(env.MAX_FILE_SIZE / 1024 / 1024)}MB)`
      : err.message;
    return res.status(status).json({ error: msg });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request body too large' });
  }
  if (err.name === 'ValidationError' && err.errors) {
    return res.status(400).json({ error: Object.values(err.errors).map((e) => e.message).join(', ') });
  }
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'value';
    return res.status(409).json({ error: `${field} already exists` });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid ID format' });
  }

  const status = err.statusCode || err.status || 500;
  if (status >= 500) console.error('Unhandled error:', err);

  // Never leak internals for unexpected 5xx errors in production.
  const message = status < 500 || err.expose || !env.isProd ? err.message : 'Internal server error';
  res.status(status).json({ error: message || 'Internal server error' });
};
