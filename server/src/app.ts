import cookieParser from 'cookie-parser';
import express, { type Express } from 'express';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { sessionSecret } from './auth.js';
import { apiNotFound, errorHandler } from './errors.js';
import { authRouter } from './routes/auth.js';
import { documentsRouter } from './routes/documents.js';
import { usersRouter } from './routes/users.js';
import type { HealthResponse } from './types.js';

const CLIENT_DIST = fileURLToPath(new URL('../../client/dist', import.meta.url));

export function createApp(): Express {
  const app = express();
  // Railway terminates TLS at one proxy hop. Trust exactly that hop so req.secure / req.protocol
  // reflect the original HTTPS request (and X-Forwarded-For can't be spoofed past it).
  if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser(sessionSecret()));

  app.get('/api/health', (_req, res) => {
    const body: HealthResponse = { ok: true };
    res.json(body);
  });
  app.use('/api/auth', authRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/documents', documentsRouter);
  app.use('/api', apiNotFound);

  if (process.env.NODE_ENV === 'production' && existsSync(CLIENT_DIST)) {
    app.use(express.static(CLIENT_DIST));
    // SPA fallback: client-side routes like /doc/:id load index.html.
    app.use((req, res, next) => {
      if (req.method !== 'GET') return next();
      res.sendFile('index.html', { root: CLIENT_DIST });
    });
  }

  app.use(errorHandler);
  return app;
}
