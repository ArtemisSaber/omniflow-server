import { describe, it, expect } from 'vitest';
import * as dbModule from './index.js';

describe('Database index', () => {
  it('should export db from client', () => {
    expect(dbModule.db).toBeDefined();
  });
});
