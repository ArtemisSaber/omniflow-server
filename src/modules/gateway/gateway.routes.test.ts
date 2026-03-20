import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { resolvePath, loadModules } from './gateway.routes.js';
import { Router } from 'express';
import { logger as gatewayLogger } from '../../infrastructure/logger.js';

vi.mock('fs/promises');
vi.mock('path', () => ({
  default: {
    join: vi.fn((...args) => args.join('/')),
    dirname: vi.fn(() => '/src/modules/gateway')
  },
  join: vi.fn((...args) => args.join('/')),
  dirname: vi.fn(() => '/src/modules/gateway')
}));
vi.mock('url', () => ({
  fileURLToPath: vi.fn(() => '/src/index.ts'),
  pathToFileURL: vi.fn((path) => ({ href: `file://${path}` }))
}));

describe('resolvePath', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const tsPath = '/path/to/module.routes.ts';
  const jsPath = '/path/to/module.routes.js';

  it('should return jsPath when only JS file exists', async () => {
    vi.mocked(fs.access).mockImplementation(async (path: string) => {
      if (path === jsPath) return undefined;
      throw new Error('ENOENT');
    });

    const result = await resolvePath(tsPath, jsPath);

    expect(result).toBe(jsPath);
    expect(fs.access).toHaveBeenCalledWith(jsPath);
    // TS should NOT be checked because JS succeeded
    expect(fs.access).not.toHaveBeenCalledWith(tsPath);
  });

  it('should return tsPath when only TS file exists', async () => {
    vi.mocked(fs.access).mockImplementation(async (path: string) => {
      if (path === tsPath) return undefined;
      throw new Error('ENOENT');
    });

    const result = await resolvePath(tsPath, jsPath);

    expect(result).toBe(tsPath);
    // JS is attempted first and fails, then TS is checked and succeeds
    expect(fs.access).toHaveBeenCalledWith(jsPath);
    expect(fs.access).toHaveBeenCalledWith(tsPath);
  });

  it('should prefer jsPath when both JS and TS files exist', async () => {
    vi.mocked(fs.access).mockResolvedValue(undefined); // both exist

    const result = await resolvePath(tsPath, jsPath);

    expect(result).toBe(jsPath);
    expect(fs.access).toHaveBeenCalledWith(jsPath);
    // Should not check TS because JS succeeded
    expect(fs.access).not.toHaveBeenCalledWith(tsPath);
  });

  it('should return null when neither file exists', async () => {
    vi.mocked(fs.access).mockRejectedValue(new Error('ENOENT'));

    const result = await resolvePath(tsPath, jsPath);

    expect(result).toBeNull();
    expect(fs.access).toHaveBeenCalledTimes(2);
  });
});

describe('loadModules', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should load modules from filesystem', async () => {
    // Mock filesystem structure
    vi.mocked(fs.readdir).mockResolvedValue(['auth', 'catalog', 'gateway']);
    vi.mocked(fs.stat).mockImplementation(async (path: string) => {
      if (path.includes('gateway')) return { isDirectory: () => false } as any;
      return { isDirectory: () => true } as any;
    });
    // Mock resolvePath: for simplicity, make it fail for all
    vi.mocked(fs.access).mockRejectedValue(new Error('ENOENT'));

    const mockImport = vi.fn().mockResolvedValue({ default: Router() });

    await expect(loadModules(mockImport)).resolves.not.toThrow();

    // import may or may not be called depending on resolvePath; expecting none
    // Actually resolvePath returns null for all, so no imports
    expect(mockImport).not.toHaveBeenCalled();
  });

  it('should handle modules with only core routes', async () => {
    vi.mocked(fs.readdir).mockResolvedValue(['testmodule']);
    vi.mocked(fs.stat).mockResolvedValue({ isDirectory: () => true });
    vi.mocked(fs.access).mockImplementation(async (path: string) => {
      if (path.includes('core')) return undefined;
      throw new Error('ENOENT');
    });

    const mockRouter = Router();
    const mockImport = vi.fn().mockResolvedValue({ default: mockRouter });

    await expect(loadModules(mockImport)).resolves.not.toThrow();

    expect(mockImport).toHaveBeenCalled();
  });

  it('should handle modules with both core and custom routes', async () => {
    vi.mocked(fs.readdir).mockResolvedValue(['fullmodule']);
    vi.mocked(fs.stat).mockResolvedValue({ isDirectory: () => true });
    // Both core and custom exist
    vi.mocked(fs.access).mockResolvedValue(undefined);

    const mockRouter = Router();
    const mockImport = vi.fn().mockResolvedValue({ default: mockRouter });

    await expect(loadModules(mockImport)).resolves.not.toThrow();

    expect(mockImport).toHaveBeenCalled(); // Should import at least once (maybe two times). At least one call.
  });

  it('should log warning for modules with no routes', async () => {
    const warnSpy = vi.spyOn(gatewayLogger, 'warn');
    vi.mocked(fs.readdir).mockResolvedValue(['emptymodule']);
    vi.mocked(fs.stat).mockResolvedValue({ isDirectory: () => true });
    vi.mocked(fs.access).mockRejectedValue(new Error('ENOENT'));

    await expect(loadModules()).resolves.not.toThrow();

    expect(warnSpy).toHaveBeenCalledWith({ moduleName: 'emptymodule' }, 'No routes found for module');
  });

  it('should log error when core module import fails', async () => {
    const errorSpy = vi.spyOn(gatewayLogger, 'error');
    vi.mocked(fs.readdir).mockResolvedValue(['badtmodule']);
    vi.mocked(fs.stat).mockResolvedValue({ isDirectory: () => true });
    // Core path exists
    vi.mocked(fs.access).mockResolvedValue(undefined);
    // Mock importer to reject for core import
    const mockImport = vi.fn().mockRejectedValue(new Error('Module load error'));

    await loadModules(mockImport);

    expect(errorSpy).toHaveBeenCalledWith(
      {
        error: expect.objectContaining({
          name: 'Error',
          message: 'Module load error',
        }),
        layer: 'core',
        moduleName: 'badtmodule',
      },
      'Failed to load core module'
    );
  });

  it('should log error when custom module import fails', async () => {
    const errorSpy = vi.spyOn(gatewayLogger, 'error');
    vi.mocked(fs.readdir).mockResolvedValue(['badtmodule']);
    vi.mocked(fs.stat).mockResolvedValue({ isDirectory: () => true });
    vi.mocked(fs.access).mockResolvedValue(undefined);
    let callCount = 0;
    const mockImport = vi.fn().mockImplementation(async (url: string) => {
      callCount++;
      if (callCount === 1) {
        // core import success
        return { default: Router() };
      } else {
        throw new Error('Custom import failed');
      }
    });

    await loadModules(mockImport);

    // Should have error for custom module
    expect(errorSpy).toHaveBeenCalledWith(
      {
        error: expect.objectContaining({
          name: 'Error',
          message: 'Custom import failed',
        }),
        layer: 'custom',
        moduleName: 'badtmodule',
      },
      'Failed to load custom module'
    );
  });

  it('should skip non-directory entries in modules directory', async () => {
    vi.mocked(fs.readdir).mockResolvedValue(['auth', 'README.md', 'somefile.txt']);
    vi.mocked(fs.stat).mockImplementation(async (path: string) => {
      if (path.includes('auth')) return { isDirectory: () => true } as any;
      return { isDirectory: () => false } as any;
    });
    vi.mocked(fs.access).mockRejectedValue(new Error('ENOENT'));

    const mockImport = vi.fn().mockResolvedValue({ default: Router() });

    await expect(loadModules(mockImport)).resolves.not.toThrow();

    // Import should not be called because no routes found
    expect(mockImport).not.toHaveBeenCalled();
  });

  it('should skip the gateway module itself', async () => {
    vi.mocked(fs.readdir).mockResolvedValue(['gateway', 'auth']);
    vi.mocked(fs.stat).mockResolvedValue({ isDirectory: () => true } as any);
    // Only auth/core exists
    vi.mocked(fs.access).mockImplementation(async (path: string) => {
      if (path.includes('auth/core')) return undefined;
      throw new Error('ENOENT');
    });

    const mockImport = vi.fn().mockResolvedValue({ default: Router() });

    await expect(loadModules(mockImport)).resolves.not.toThrow();

    // Should only try to import auth (core), so import called once
    expect(mockImport).toHaveBeenCalledTimes(1);
  });
});
