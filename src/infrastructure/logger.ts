import pino from 'pino';

/**
 * Logger configuration based on environment
 */
const getLoggerConfig = () => {
  const isDevelopment = process.env['NODE_ENV'] === 'development';
  const isTest = process.env['NODE_ENV'] === 'test';

  const baseConfig = {
    level: isDevelopment ? 'debug' : isTest ? 'info' : 'warn',
    timestamp: pino.stdTimeFunctions.isoTime,
    base: {
      service: 'omniflow-server',
      env: process.env['NODE_ENV'] || 'development',
    },
  };

  // Add pretty printing in development
  if (isDevelopment) {
    return {
      ...baseConfig,
      transport: {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
        },
      },
    };
  }

  return baseConfig;
};

/**
 * Create and configure the application logger
 * Uses Pino for high-performance structured logging
 */
export const logger = pino(getLoggerConfig());

/**
 * Request-scoped logger wrapper for Express middleware
 * Creates a child logger with request-specific context
 */
export const createRequestLogger = (req: { method?: string; url?: string; headers?: Record<string, string | string[] | undefined> } = {}) => {
  const headers = req.headers || {};
  const requestId = headers['x-request-id'] as string | undefined;

  const childLogger = logger.child({
    request: {
      method: req.method ?? 'unknown',
      url: req.url ?? 'unknown',
      requestId,
    },
  });

  return childLogger;
};

/**
 * Convenience methods for common log operations
 */
export const serializeError = (error: unknown) => {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      stack: error.stack,
    };
  }

  return error;
};

export const logError = (error: unknown, context?: Record<string, unknown>) => {
  const serializedError = serializeError(error);
  const message = error instanceof Error ? `${error.name}: ${error.message}` : 'Unhandled error';

  logger.error(
    {
      error: serializedError,
      ...context,
    },
    message
  );
};

export const logWarning = (message: string, context?: Record<string, unknown>) => {
  if (context) {
    logger.warn(context, message);
  } else {
    logger.warn(message);
  }
};

export const logInfo = (message: string, context?: Record<string, unknown>) => {
  if (context) {
    logger.info(context, message);
  } else {
    logger.info(message);
  }
};

export const logDebug = (message: string, context?: Record<string, unknown>) => {
  if (context) {
    logger.debug(context, message);
  } else {
    logger.debug(message);
  }
};
