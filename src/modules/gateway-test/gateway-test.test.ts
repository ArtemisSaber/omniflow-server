import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import createApp from '../../app.js';
import type { Express } from 'express';

describe('Dummy Module (Custom only)', () => {
  let app: Express;

  beforeAll(async () => {
    app = await createApp();
  });

  it('should return 404 for non-existent route in custom-only module', async () => {
    const response = await request(app).get('/api/gateway-test/non-existent');
    expect(response.status).toBe(404);
  });

  it('should return 200 for existent route in custom-only module', async () => {
    const response = await request(app).get('/api/gateway-test/test');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ message: 'gateway-test custom' });
  });
});
