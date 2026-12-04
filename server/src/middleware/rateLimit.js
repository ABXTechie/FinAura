import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { env } from '../config/env.js';

const handler = (_req, res, _next, options) =>
  res.status(options.statusCode).json({ success: false, error: { code: 'RATE_LIMITED', message: 'Too many requests. Please slow down and try again shortly.' } });

const common = { standardHeaders: 'draft-8', legacyHeaders: false, handler, skip: () => env.isTest && !process.env.TEST_RATE_LIMIT };

export const apiLimiter = rateLimit({ ...common, windowMs: 15 * 60 * 1000, limit: 600 });

// AI calls are expensive: limit per authenticated user (or per IP for the public demo).
export const aiLimiter = rateLimit({
  ...common,
  windowMs: 60 * 1000,
  limit: 15,
  keyGenerator: (req) => (req.user ? `u:${req.user.id}` : `ip:${ipKeyGenerator(req.ip || '')}`),
});

export const demoAiLimiter = rateLimit({ ...common, windowMs: 60 * 1000, limit: 8 });
