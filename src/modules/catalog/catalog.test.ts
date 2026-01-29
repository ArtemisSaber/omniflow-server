import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import createApp from '../../app.js';
import type { Express } from 'express';

describe('Catalog Module', () => {
  let app: Express;

  beforeAll(async () => {
    app = await createApp();
  });

  it('should return a list of items from the catalog', async () => {
    const response = await request(app).get('/api/catalog/items');
    
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      items: [
        { id: 1, name: 'Item 1' },
        { id: 2, name: 'Item 2' }
      ]
    });
  });
});
