import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { env } from './config/env';
import apiRoutes from './routes';
import { notFound, errorHandler } from './middleware/error';
import { sanitizeRequest, apiLimiter } from './middleware/security';

export const app = express();

// Trust the first proxy hop so req.ip (used by rate-limiting) is accurate
// behind a reverse proxy / load balancer in production.
app.set('trust proxy', 1);

// Security headers.
app.use(helmet());

app.use(
  cors({
    origin: env.clientUrl,
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(cookieParser());
app.use(sanitizeRequest);
if (!env.isProd) app.use(morgan('dev'));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Overall rate limit on the API surface.
app.use('/api', apiLimiter, apiRoutes);

app.use(notFound);
app.use(errorHandler);
