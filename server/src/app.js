import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import { env } from './config/env.js';
import api from './routes/index.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // Render / Vercel sit behind one proxy hop

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));
  app.use(
    cors({
      origin(origin, cb) {
        // allow non-browser clients (no Origin) and configured origins; *.vercel.app previews only when explicitly allowed
        if (!origin || env.CLIENT_ORIGINS.includes(origin)) return cb(null, true);
        if (process.env.ALLOW_VERCEL_PREVIEWS === 'true' && /^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(origin)) return cb(null, true);
        // local development: any localhost / 127.0.0.1 port (never in production)
        if (!env.isProduction && /^http:\/\/(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(origin)) return cb(null, true);
        return cb(null, false);
      },
      methods: ['GET', 'POST', 'PATCH', 'DELETE'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 600,
    }),
  );
  app.use(compression());
  app.use(express.json({ limit: '600kb' }));

  app.get('/', (_req, res) => res.json({ success: true, data: { name: 'FinAura API', docs: '/api/health' } }));
  app.use('/api', apiLimiter, api);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
