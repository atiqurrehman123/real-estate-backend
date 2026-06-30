import { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';

// Recursively strip keys that could be MongoDB operators ($...) or dotted
// paths, neutralising NoSQL-injection attempts.
function scrub(obj: unknown): void {
  if (!obj || typeof obj !== 'object') return;
  for (const key of Object.keys(obj as Record<string, unknown>)) {
    if (key.startsWith('$') || key.includes('.')) {
      delete (obj as Record<string, unknown>)[key];
    } else {
      scrub((obj as Record<string, unknown>)[key]);
    }
  }
}

// Express 5 makes req.query read-only, so we deep-clean its nested values in
// place (and fully clean the mutable body/params).
export function sanitizeRequest(req: Request, _res: Response, next: NextFunction) {
  scrub(req.body);
  scrub(req.params);
  if (req.query) {
    for (const key of Object.keys(req.query)) {
      scrub((req.query as Record<string, unknown>)[key]);
    }
  }
  next();
}

// Generous overall cap to blunt abuse without affecting normal browsing.
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests. Please try again later.' },
});

// Tight cap on auth endpoints to slow brute-force / credential stuffing.
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many attempts. Please try again in a few minutes.' },
});
