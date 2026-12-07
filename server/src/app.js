import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import { getEnv } from './config/env.js';
import { requestIdMiddleware } from './middleware/requestId.js';
import { globalLimiter } from './middleware/rateLimiter.js';
import { sanitizeNoSqlKeys } from './middleware/validate.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';
import authRoutes from './modules/auth/auth.routes.js';
import usersRoutes from './modules/users/users.routes.js';
import settingsRoutes from './modules/settings/settings.routes.js';
import categoriesRoutes from './modules/categories/categories.routes.js';
import transactionsRoutes from './modules/transactions/transactions.routes.js';
import budgetsRoutes from './modules/budgets/budgets.routes.js';
import goalsRoutes from './modules/goals/goals.routes.js';
import recurringRoutes from './modules/recurring/recurring.routes.js';
import analyticsRoutes from './modules/analytics/analytics.routes.js';
import notificationsRoutes from './modules/notifications/notifications.routes.js';
import adminRoutes from './modules/admin/admin.routes.js';
import aiRoutes from './modules/ai/ai.routes.js';

export function createApp() {
  const env = getEnv();
  const app = express();

  const allowedOrigins = env.corsOrigin
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  app.set('trust proxy', 1);
  app.use(requestIdMiddleware);
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
    })
  );
  app.use(globalLimiter);
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use(sanitizeNoSqlKeys);

  app.get('/api/v1/health', (_req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    res.status(dbReady ? 200 : 503).json({
      success: dbReady,
      data: {
        status: dbReady ? 'ok' : 'degraded',
        database: dbReady ? 'connected' : 'disconnected',
      },
      meta: { requestId: res.locals.requestId },
    });
  });

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/users', usersRoutes);
  app.use('/api/v1/settings', settingsRoutes);
  app.use('/api/v1/categories', categoriesRoutes);
  app.use('/api/v1/transactions', transactionsRoutes);
  app.use('/api/v1/budgets', budgetsRoutes);
  app.use('/api/v1/goals', goalsRoutes);
  app.use('/api/v1/recurring', recurringRoutes);
  app.use('/api/v1/analytics', analyticsRoutes);
  app.use('/api/v1/notifications', notificationsRoutes);
  app.use('/api/v1/admin', adminRoutes);
  app.use('/api/v1/ai', aiRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
