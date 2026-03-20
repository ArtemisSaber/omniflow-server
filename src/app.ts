import express from 'express';
import { Request, Response, NextFunction } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { pinoHttp } from 'pino-http';
import gatewayRoutes, { loadModules } from './modules/gateway/gateway.routes.js';
import { db } from './infrastructure/database/index.js';
import { ValidationError } from './middleware/validation.js';
import { logger, createRequestLogger, serializeError } from './infrastructure/logger.js';

// Exported for testing
export const errorHandler = (err: unknown, req: Request, res: Response, _next: NextFunction) => {
  const requestLogger = createRequestLogger(req);

  // Log the error with full details
  requestLogger.error(
    {
      error: serializeError(err),
    },
    err instanceof Error ? `${err.name}: ${err.message}` : 'Unhandled error'
  );

  // Handle validation errors
  if (err instanceof ValidationError) {
    const attachedErrors = res.validationErrors;
    const validationErrors = attachedErrors ||
      (err.validationErrors?.issues.map((issue): { path: string; message: string } => ({
        path: issue.path.join('.'),
        message: issue.message
      })));
    return res.status(400).json({
      error: 'Validation failed',
      validationErrors
    });
  }

  // Handle standard errors
  if (err instanceof Error) {
    return res.status(500).json({
      error: 'Internal server error',
      message: process.env['NODE_ENV'] === 'development' ? err.message : undefined
    });
  }

  // Fallback for non-Error throwables
  return res.status(500).json({ error: 'Internal server error' });
};

// Exported for testing
export const shutdown = async (signal: string) => {
  logger.info(`\n${signal} received. Shutting down gracefully...`);
  await db.disconnect();
  process.exit(0);
};

let shutdownHooksRegistered = false;

const registerProcessHooks = () => {
  if (shutdownHooksRegistered) {
    return;
  }

  shutdownHooksRegistered = true;

  process.once('SIGINT', () => { void shutdown('SIGINT'); });
  process.once('SIGTERM', () => { void shutdown('SIGTERM'); });
  process.once('uncaughtException', error => {
    logger.fatal({ error: serializeError(error) }, 'Uncaught exception');
    void shutdown('uncaughtException');
  });
  process.once('unhandledRejection', reason => {
    logger.fatal({ error: serializeError(reason) }, 'Unhandled rejection');
    void shutdown('unhandledRejection');
  });
};

export const createApp = async () => {
  const app = express();

  // Request logging middleware (only in development/test for performance)
  if (process.env['NODE_ENV'] !== 'production') {
    app.use(pinoHttp());
  }

  // Security middlewares
  app.use(helmet());
  app.use(cors());

  app.use(express.json());

  // Connect to database
  await db.connect();
  logger.info('Database connected');

  // Load dynamic modules
  await loadModules();

  // Use Gateway for all API requests
  app.use('/api', gatewayRoutes);

  // Database health check endpoint
  app.get('/api/health/db', async (_req: Request, res: Response) => {
    const health = await db.checkHealth();
    res.status(health.status === 'ok' ? 200 : 503).json(health);
  });

  // Error handling middleware
  app.use(errorHandler);

  // Graceful shutdown
  registerProcessHooks();

  return app;
};

// For backward compatibility and simple usage, we can export a promise or just the function
export default createApp;
