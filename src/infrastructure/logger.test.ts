import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';

const pinoState = vi.hoisted(() => {
  const childLogger = {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
  };

  const rootLogger = {
    child: vi.fn(() => childLogger),
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
  };

  const pino = vi.fn(() => rootLogger) as typeof vi.fn & {
    stdTimeFunctions: { isoTime: string };
  };
  pino.stdTimeFunctions = {
    isoTime: 'isoTime',
  };

  return {
    childLogger,
    rootLogger,
    pino,
  };
});

vi.mock('pino', () => ({
  default: pinoState.pino,
}));

async function loadLoggerModule() {
  vi.resetModules();
  return import('./logger.js');
}

describe('logger utilities', () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it('uses development config with pretty transport', async () => {
    vi.stubEnv('NODE_ENV', 'development');

    const module = await loadLoggerModule();

    expect(pinoState.pino).toHaveBeenCalledWith(
      expect.objectContaining({
        level: 'debug',
        timestamp: 'isoTime',
        base: {
          service: 'omniflow-server',
          env: 'development',
        },
        transport: expect.objectContaining({
          target: 'pino-pretty',
          options: expect.objectContaining({
            colorize: true,
            translateTime: 'SYS:standard',
            ignore: 'pid,hostname',
          }),
        }),
      })
    );

    expect(module.logger).toBe(pinoState.rootLogger);
  });

  it('uses test config without transport', async () => {
    vi.stubEnv('NODE_ENV', 'test');

    await loadLoggerModule();

    expect(pinoState.pino).toHaveBeenCalledWith(
      expect.objectContaining({
        level: 'info',
        timestamp: 'isoTime',
        base: {
          service: 'omniflow-server',
          env: 'test',
        },
      })
    );
    expect(pinoState.pino.mock.calls[0][0]).not.toHaveProperty('transport');
  });

  it('creates request logger with request metadata', async () => {
    vi.stubEnv('NODE_ENV', 'test');
    const { createRequestLogger } = await loadLoggerModule();

    const request = {
      method: 'POST',
      url: '/api/items',
      headers: {
        'x-request-id': 'req-123',
      },
    };

    const child = createRequestLogger(request);

    expect(pinoState.rootLogger.child).toHaveBeenCalledWith({
      request: {
        method: 'POST',
        url: '/api/items',
        requestId: 'req-123',
      },
    });
    expect(child).toBe(pinoState.childLogger);
  });

  it('serializes errors and non-errors', async () => {
    vi.stubEnv('NODE_ENV', 'test');
    const { serializeError } = await loadLoggerModule();
    const error = new Error('boom');

    expect(serializeError(error)).toEqual(
      expect.objectContaining({
        name: 'Error',
        message: 'boom',
        stack: expect.any(String),
      })
    );
    expect(serializeError('plain')).toBe('plain');
  });

  it('logs errors with the correct message shape', async () => {
    vi.stubEnv('NODE_ENV', 'test');
    const { logError } = await loadLoggerModule();

    logError(new Error('boom'), { moduleName: 'gateway' });

    expect(pinoState.rootLogger.error).toHaveBeenCalledWith(
      {
        error: expect.objectContaining({
          name: 'Error',
          message: 'boom',
        }),
        moduleName: 'gateway',
      },
      'Error: boom'
    );

    logError('plain');

    expect(pinoState.rootLogger.error).toHaveBeenLastCalledWith(
      {
        error: 'plain',
      },
      'Unhandled error'
    );
  });

  it('logs warnings, info, and debug with or without context', async () => {
    vi.stubEnv('NODE_ENV', 'test');
    const { logWarning, logInfo, logDebug } = await loadLoggerModule();

    logWarning('warn message');
    logWarning('warn context', { moduleName: 'gateway' });
    logInfo('info message');
    logInfo('info context', { moduleName: 'gateway' });
    logDebug('debug message');
    logDebug('debug context', { moduleName: 'gateway' });

    expect(pinoState.rootLogger.warn).toHaveBeenNthCalledWith(1, 'warn message');
    expect(pinoState.rootLogger.warn).toHaveBeenNthCalledWith(2, { moduleName: 'gateway' }, 'warn context');
    expect(pinoState.rootLogger.info).toHaveBeenNthCalledWith(1, 'info message');
    expect(pinoState.rootLogger.info).toHaveBeenNthCalledWith(2, { moduleName: 'gateway' }, 'info context');
    expect(pinoState.rootLogger.debug).toHaveBeenNthCalledWith(1, 'debug message');
    expect(pinoState.rootLogger.debug).toHaveBeenNthCalledWith(2, { moduleName: 'gateway' }, 'debug context');
  });
});
