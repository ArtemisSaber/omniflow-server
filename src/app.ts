import express from 'express';
import gatewayRoutes, { loadModules } from './modules/gateway/gateway.routes.js';

export const createApp = async () => {
  const app = express();

  app.use(express.json());

  // Load dynamic modules
  await loadModules();

  // Use Gateway for all API requests
  app.use('/api', gatewayRoutes);

  return app;
};

// For backward compatibility and simple usage, we can export a promise or just the function
export default createApp;
