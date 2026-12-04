import 'express-async-errors';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import mongoose from 'mongoose';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { env } from './config/env.js';
import authRoutes from './routes/auth.js';
import paperRoutes from './routes/papers.js';
import chatRoutes from './routes/chat.js';
import notesRoutes from './routes/notes.js';
import aiRoutes from './routes/ai.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { apiLimiter } from './middleware/rateLimit.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const createApp = () => {
  const app = express();

  app.disable('x-powered-by');
  if (env.TRUST_PROXY) {
    app.set('trust proxy', /^\d+$/.test(env.TRUST_PROXY) ? Number(env.TRUST_PROXY) : env.TRUST_PROXY);
  }

  app.use(helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        'script-src': ["'self'"],
        'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        'font-src': ["'self'", 'https://fonts.gstatic.com', 'data:'],
        'img-src': ["'self'", 'data:', 'blob:'],
        'worker-src': ["'self'", 'blob:'],
        'connect-src': ["'self'"],
        'object-src': ["'none'"],
        'frame-ancestors': ["'none'"]
      }
    }
  }));
  app.use(cors({ origin: env.CLIENT_URL.split(',').map((s) => s.trim()) }));
  // Skip compression for SSE so tokens are flushed immediately.
  app.use(compression({ filter: (req, res) => !String(res.getHeader('Content-Type') || '').includes('text/event-stream') && compression.filter(req, res) }));
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (req, res) => {
    const dbUp = mongoose.connection.readyState === 1;
    res.status(dbUp ? 200 : 503).json({
      status: dbUp ? 'ok' : 'degraded',
      db: dbUp ? 'up' : 'down',
      ai: env.GROQ_API_KEY ? 'configured' : 'not_configured',
      timestamp: new Date().toISOString()
    });
  });

  app.use('/api', apiLimiter);
  app.use('/api/auth', authRoutes);
  app.use('/api/papers', paperRoutes);
  app.use('/api/chat', chatRoutes);
  app.use('/api/notes', notesRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api', notFound);

  // Optionally serve the built SPA from the same origin (single-container deploys).
  if (env.SERVE_FRONTEND) {
    const dist = path.resolve(process.env.FRONTEND_DIST || path.join(__dirname, '../frontend/dist'));
    if (fs.existsSync(dist)) {
      app.use(express.static(dist, { index: false, maxAge: '1y', immutable: true }));
      app.get('*', (req, res, next) => {
        // Missing files (broken asset links, probes for /uploads) must 404, not return the SPA shell.
        if (path.extname(req.path) || req.path.startsWith('/assets/') || req.path.startsWith('/uploads/')) return next();
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(path.join(dist, 'index.html'));
      });
    } else {
      console.warn(`⚠️  SERVE_FRONTEND=true but ${dist} does not exist. Run "npm run build" first.`);
    }
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
};
