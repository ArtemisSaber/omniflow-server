import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'fs';
import { resolvePath } from './gateway.routes.js';

vi.mock('fs');

describe('resolvePath', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  const tsPath = '/path/to/module.routes.ts';
  const jsPath = '/path/to/module.routes.js';

  it('should return jsPath when only JS file exists', () => {
    vi.mocked(fs.existsSync).mockImplementation((path) => path === jsPath);
    
    const result = resolvePath(tsPath, jsPath);
    
    expect(result).toBe(jsPath);
    expect(fs.existsSync).toHaveBeenCalledWith(jsPath);
  });

  it('should return tsPath when only TS file exists', () => {
    vi.mocked(fs.existsSync).mockImplementation((path) => path === tsPath);
    
    const result = resolvePath(tsPath, jsPath);
    
    expect(result).toBe(tsPath);
    expect(fs.existsSync).toHaveBeenCalledWith(jsPath);
    expect(fs.existsSync).toHaveBeenCalledWith(tsPath);
  });

  it('should prefer jsPath when both JS and TS files exist', () => {
    vi.mocked(fs.existsSync).mockReturnValue(true);
    
    const result = resolvePath(tsPath, jsPath);
    
    expect(result).toBe(jsPath);
    expect(fs.existsSync).toHaveBeenCalledWith(jsPath);
    // Should not even check TS if JS exists
    expect(fs.existsSync).not.toHaveBeenCalledWith(tsPath);
  });

  it('should return null when neither file exists', () => {
    vi.mocked(fs.existsSync).mockReturnValue(false);
    
    const result = resolvePath(tsPath, jsPath);
    
    expect(result).toBeNull();
    expect(fs.existsSync).toHaveBeenCalledTimes(2);
  });
});
