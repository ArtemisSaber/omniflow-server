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
 * Helper to resolve existing path, preferring .js over .ts.
 */
export const resolvePath = (tsPath: string, jsPath: string) => {
  if (fs.existsSync(jsPath)) return jsPath;
  if (fs.existsSync(tsPath)) return tsPath;
  return null;
};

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

    let coreRouter: any = null;
    let customRouter: any = null;


    // Load core layer
    const coreTsPath = path.join(moduleDir, 'core', `${moduleName}.routes.ts`);
    const coreJsPath = path.join(moduleDir, 'core', `${moduleName}.routes.js`);
    const resolvedCorePath = resolvePath(coreTsPath, coreJsPath);
    if (resolvedCorePath) {
      try {
        const moduleUrl = pathToFileURL(resolvedCorePath).href;
        const module = await import(moduleUrl);
        coreRouter = module.default;
      } catch (error) {
        console.error(`❌ [Gateway] Failed to load core module ${moduleName}:`, error);
      }
    }

    // Load custom layer
    const customTsPath = path.join(moduleDir, 'custom', `${moduleName}.routes.ts`);
    const customJsPath = path.join(moduleDir, 'custom', `${moduleName}.routes.js`);
    const resolvedCustomPath = resolvePath(customTsPath, customJsPath);
    if (resolvedCustomPath) {
      try {
        const moduleUrl = pathToFileURL(resolvedCustomPath).href;
        const module = await import(moduleUrl);
        customRouter = module.default;
      } catch (error) {
        console.error(`❌ [Gateway] Failed to load custom module ${moduleName}:`, error);
      }
    }

    if (coreRouter || customRouter) {
      // Dispatcher middleware
      router.use(`/${moduleName}`, (req, res, next) => {
        const requestedLayer = req.headers['x-layer'];

        // If core is explicitly requested, use it
        if (requestedLayer === 'core' && coreRouter) {
          return coreRouter(req, res, next);
        }

        // Otherwise, try custom first, then fallback to core
        if (customRouter) {
          return customRouter(req, res, (err: any) => {
            if (err) return next(err);
            if (coreRouter) {
              return coreRouter(req, res, next);
            }
            next();
          });
        }

        // If only core exists
        if (coreRouter) {
          return coreRouter(req, res, next);
        }
      });
      console.log(`📦 [Gateway] Loaded module: ${moduleName} (core: ${!!coreRouter}, custom: ${!!customRouter})`);
    } else {
      console.warn(`⚠️ [Gateway] No routes found for module: ${moduleName}`);
    }
  }
};

export default router;
