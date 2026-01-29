import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = Router();

// Health check for the gateway itself
router.get('/health', (req, res) => {
  res.json({ status: 'Gateway is operational' });
});

/**
 * Dynamically loads and mounts modules from the src/modules directory.
 */
export const loadModules = async () => {
  const modulesPath = path.join(__dirname, '..');
  const modules = fs.readdirSync(modulesPath);

  for (const moduleName of modules) {
    // Skip gateway itself and non-directories
    if (moduleName === 'gateway') continue;
    
    const moduleDir = path.join(modulesPath, moduleName);
    if (!fs.statSync(moduleDir).isDirectory()) continue;

    const routesFile = `${moduleName}.routes.ts`;
    const routesPath = path.join(moduleDir, routesFile);

    if (fs.existsSync(routesPath)) {
      try {
        // Use pathToFileURL to create an absolute URL for the dynamic import.
        // We target the .js extension because ts-node/esm expects it, 
        // and it works for both source (.ts) and compiled (.js) files.
        const absoluteRoutesPath = path.join(moduleDir, `${moduleName}.routes.js`);
        const moduleUrl = pathToFileURL(absoluteRoutesPath).href;
        const module = await import(moduleUrl);
        
        router.use(`/${moduleName}`, module.default);
        console.log(`📦 [Gateway] Loaded module: ${moduleName}`);
      } catch (error) {
        console.error(`❌ [Gateway] Failed to load module ${moduleName}:`, error);
      }
    }
  }
};

export default router;
