import createApp from './app.js';
import { parseEnv } from './config/index.js';
import { logger, serializeError } from './infrastructure/logger.js';

// Validate environment variables at startup
let config;
try {
  config = parseEnv();
} catch (error) {
  logger.fatal(
    {
      error: serializeError(error),
    },
    'Failed to parse environment configuration'
  );
  process.exit(1);
}

const isProd = config.NODE_ENV === 'production';
const HTTP_PORT = config.HTTP_PORT ?? (isProd ? 80 : 8080);
const HTTPS_PORT = config.HTTPS_PORT ?? (isProd ? 443 : 8443);

createApp().then(app => {
  // Primary listener
  app.listen(HTTP_PORT, () => {
    logger.info({ port: HTTP_PORT, url: `http://localhost:${HTTP_PORT}` }, 'OmniFlow Server (Primary) ready');
  });

  // Secondary listener (for traffic from Caddy's HTTPS)
  app.listen(HTTPS_PORT, () => {
    logger.info({ port: HTTPS_PORT, url: `http://localhost:${HTTPS_PORT}` }, 'OmniFlow Server (Secondary) ready');
  });
}).catch(error => {
  logger.fatal({ error: serializeError(error) }, 'Failed to start server');
  process.exit(1);
});
