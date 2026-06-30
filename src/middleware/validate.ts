import { Request, Response, NextFunction } from 'express';
import { ZodSchema } from 'zod';

type Source = 'body' | 'query' | 'params';

export const validate =
  (schema: ZodSchema, source: Source = 'body') =>
  (req: Request, _res: Response, next: NextFunction) => {
    try {
      const parsed = schema.parse(req[source]);
      // Store parsed/coerced result for downstream handlers.
      (req as unknown as Record<string, unknown>)[`valid_${source}`] = parsed;
      next();
    } catch (err) {
      next(err);
    }
  };
