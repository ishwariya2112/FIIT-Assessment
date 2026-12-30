import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env.js';
import { swaggerDocument } from './config/swagger.js';
import { apiLimiter } from './middleware/rateLimit.js';
import authRoutes from './modules/auth/auth.routes.js';
import policyRoutes from './modules/policies/policies.routes.js';
import profileRoutes from './modules/profiles/profiles.routes.js';
import assessmentRoutes from './modules/assessments/assessments.routes.js';
import attemptRoutes from './modules/attempts/attempts.routes.js';
import resultRoutes from './modules/results/results.routes.js';
import adminRoutes from './modules/admin/admin.routes.js';

export function createApp() {
  const app = express();

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(
    cors({
      origin: env.clientOrigin,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());
  if (env.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }

  app.use('/api', apiLimiter);

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
  app.use('/api/auth', authRoutes);
  app.use('/api/policies', policyRoutes);
  app.use('/api/profile', profileRoutes);
  app.use('/api/assessments', assessmentRoutes);
  app.use('/api/attempts', attemptRoutes);
  app.use('/api/results', resultRoutes);
  app.use('/api/admin', adminRoutes);

  app.use((req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Endpoint not found' } });
  });

  app.use((err, req, res, next) => {
    const statusCode = err.statusCode || 500;
    if (statusCode >= 500 && env.nodeEnv !== 'test') {
      console.error('Unhandled error:', err);
    }
    res.status(statusCode).json({
      error: {
        code: err.code || 'INTERNAL_ERROR',
        message: err.message || 'Internal server error',
        details: err.details || null,
      },
    });
  });

  return app;
}
