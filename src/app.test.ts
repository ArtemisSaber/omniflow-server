import { describe, it, expect } from 'vitest';
import request from 'supertest';
import createApp from './app.js';

describe('GET /api/health', () => {
  it('should return 200 and ok status', async () => {
    const app = await createApp();
    const response = await request(app).get('/api/health');
    
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: 'Gateway is operational'
    });
  });
});
