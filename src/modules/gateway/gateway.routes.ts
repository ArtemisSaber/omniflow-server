import { Router, RequestHandler } from 'express';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { logger, serializeError } from '../../infrastructure/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = Router();

/**
 * Creates the dispatcher middleware that routes requests to custom (with core fallback)
 * or core directly, depending on the x-layer header and available routers.
 *
 * This function is exported for unit testing the branching logic.
 */
export function createDispatcher(
  coreRouter: RequestHandler | null,
  customRouter: RequestHandler | null
): RequestHandler {
  return (req, res, next) => {
    const requestedLayer = req.headers['x-layer'];

    // If core is explicitly requested, use it
    if (requestedLayer === 'core' && coreRouter) {
      return coreRouter(req, res, next);
    }

    // Otherwise, try custom first, then fallback to core
    if (customRouter) {
      return customRouter(req, res, (err: unknown) => {
        if (err) {
          // Propagate error and stop (do not call next again)
          return next(err instanceof Error ? err : new Error(String(err)));
        }
        if (coreRouter) {
          return coreRouter(req, res, next);
        }
        return next();
      });
    }

    // If only core exists
    if (coreRouter) {
      return coreRouter(req, res, next);
    }

    // No router matched
    return next();
  };
}

// Health check for the gateway itself
router.get('/health', (_req, res) => {
  res.json({ status: 'Gateway is operational' });
});

/**
 * Helper to resolve existing path, preferring .js over .ts.
 */
export const resolvePath = async (tsPath: string, jsPath: string) => {
  try {
    if (await fs.access(jsPath).then(() => true).catch(() => false)) {
      return jsPath;
    }
  } catch {
    // ignore and check ts
  }
  try {
    if (await fs.access(tsPath).then(() => true).catch(() => false)) {
      return tsPath;
    }
  } catch {
    // ignore
  }
  return null;
};

/**
 * Helper to load a specific layer (core or custom) for a module.
 */
const loadLayer = async (
  moduleName: string,
  layer: 'core' | 'custom',
  moduleDir: string,
  importer: (url: string) => Promise<{ default: RequestHandler }>
): Promise<RequestHandler | null> => {
  const tsPath = path.join(moduleDir, layer, `${moduleName}.routes.ts`);
  const jsPath = path.join(moduleDir, layer, `${moduleName}.routes.js`);
  const resolvedPath = await resolvePath(tsPath, jsPath);

  if (!resolvedPath) {
    return null;
  }

  try {
    const moduleUrl = pathToFileURL(resolvedPath).href;
    const loadedModule = await importer(moduleUrl);
    return loadedModule.default;
  } catch (error) {
    logger.error(
      {
        error: serializeError(error),
        layer,
        moduleName,
      },
      `Failed to load ${layer} module`
    );
    return null;
  }
};

/**
 * Dynamically loads and mounts modules from the src/modules directory.
 * @param importer - Optional custom importer function for testing (default: native import)
 */
export const loadModules = async (
  importer: (url: string) => Promise<{ default: RequestHandler }> = (url) => import(url)
) => {
  const modulesPath = path.join(__dirname, '..');
  const modules = await fs.readdir(modulesPath);
  const statResults = await Promise.all(
    modules.map(async moduleDir => {
      const fullPath = path.join(modulesPath, moduleDir);
      try {
        const stat = await fs.stat(fullPath);
        return { name: moduleDir, isDir: stat.isDirectory() };
      } catch {
        return { name: moduleDir, isDir: false };
      }
    })
  );

  const loadPromises = statResults
    .filter(dir => dir.isDir && dir.name !== 'gateway')
    .map(async ({ name: moduleName }) => {
      const moduleDir = path.join(modulesPath, moduleName);
      const [coreRouter, customRouter] = await Promise.all([
        loadLayer(moduleName, 'core', moduleDir, importer),
        loadLayer(moduleName, 'custom', moduleDir, importer)
      ]);

      if (coreRouter || customRouter) {
        // Use the shared, testable dispatcher
        router.use(`/${moduleName}`, createDispatcher(coreRouter, customRouter));
        logger.info({ moduleName, core: !!coreRouter, custom: !!customRouter }, 'Loaded module');
      } else {
        logger.warn({ moduleName }, 'No routes found for module');
      }
    });

  await Promise.all(loadPromises);
};

export default router;
