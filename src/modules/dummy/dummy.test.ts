import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import createApp from '../../app.js';
import type { Express } from 'express';

describe('Dynamic Discovery', () => {
  let app: Express;

  beforeAll(async () => {
    app = await createApp();
  });

  it('should automatically discover and load the dummy module', async () => {
    const response = await request(app).get('/api/dummy/test');
    
    expect(response.status).toBe(200);
    expect(response.body.message).toBe('Dummy module works!');
  });
});
