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

    // 2-Layer Discovery: Priority to 'custom', fallback to 'core'
    const layers = ['custom', 'core'];
    let loaded = false;

    for (const layer of layers) {
      const layerDir = path.join(moduleDir, layer);
      if (!fs.existsSync(layerDir)) continue;

      const routesFile = `${moduleName}.routes.ts`;
      const routesPath = path.join(layerDir, routesFile);

      if (fs.existsSync(routesPath)) {
        try {
          // Use pathToFileURL for ESM compatibility
          const absoluteRoutesPath = path.join(layerDir, `${moduleName}.routes.js`);
          const moduleUrl = pathToFileURL(absoluteRoutesPath).href;
          const module = await import(moduleUrl);
          
          router.use(`/${moduleName}`, module.default);
          console.log(`📦 [Gateway] Loaded module: ${moduleName} (${layer} layer)`);
          loaded = true;
        } catch (error) {
          console.error(`❌ [Gateway] Failed to load module ${moduleName} from ${layer}:`, error);
        }
      }
    }

    if (!loaded) {
      console.warn(`⚠️ [Gateway] No routes found for module: ${moduleName}`);
    }
  }
};

export default router;
