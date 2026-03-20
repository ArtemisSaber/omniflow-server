import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import request from 'supertest';
import createApp, { errorHandler, shutdown } from './app.js';
import type { Express } from './app.js';
import { db as testDb, resetDatabase } from './infrastructure/database/index.js';

describe('App', () => {
  let app: Express;

  beforeAll(async () => {
    app = await createApp();
  });

  afterAll(async () => {
    await resetDatabase();
  });

  describe('GET /api/health', () => {
    it('should return 200 and ok status', async () => {
      const response = await request(app).get('/api/health');
      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        status: 'Gateway is operational'
      });
    });
  });

  describe('GET /api/health/db', () => {
    it('should return 200 and healthy status', async () => {
      const response = await request(app).get('/api/health/db');
      expect(response.status).toBe(200);
      expect(response.body.status).toBe('ok');
    });
  });

  describe('Error handling middleware', () => {
    it('should return 500 for unhandled errors', async () => {
      const req = {} as any;
      const res = { status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnThis() } as any;
      const next = vi.fn();

      await errorHandler(new Error('Test error'), req, res, next);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({ error: 'Internal server error' });
    });
  });

  describe('Graceful shutdown', () => {
    it('should call db.disconnect and exit on SIGTERM', async () => {
      const disconnectSpy = vi.spyOn(testDb, 'disconnect');
      const exitSpy = vi.spyOn(process, 'exit').mockImplementation(() => { throw new Error('process.exit mocked'); });

      await expect(shutdown('SIGTERM')).rejects.toThrow('process.exit mocked');

      expect(disconnectSpy).toHaveBeenCalled();
      expect(exitSpy).toHaveBeenCalledWith(0);

      exitSpy.mockRestore();
    });
  });
});
