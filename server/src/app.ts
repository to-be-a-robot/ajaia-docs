import express, { type Express } from 'express';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { ApiError, HealthResponse } from './types.js';

const CLIENT_DIST = fileURLToPath(new URL('../../client/dist', import.meta.url));

export function createApp(): Express {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    const body: HealthResponse = { ok: true };
    res.json(body);
  });

  // Unknown API routes get a JSON 404, never the SPA's index.html.
  app.use('/api', (_req, res) => {
    const body: ApiError = { error: { code: 'not_found', message: 'Not found' } };
    res.status(404).json(body);
  });

  if (process.env.NODE_ENV === 'production' && existsSync(CLIENT_DIST)) {
    app.use(express.static(CLIENT_DIST));
    // SPA fallback: client-side routes like /doc/:id load index.html.
    app.use((req, res, next) => {
      if (req.method !== 'GET') return next();
      res.sendFile('index.html', { root: CLIENT_DIST });
    });
  }

  return app;
}
