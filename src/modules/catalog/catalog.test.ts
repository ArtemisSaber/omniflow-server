import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import createApp from '../../app.js';
import type { Express } from 'express';
import { resetDatabase } from '../../infrastructure/database/index.js';

describe('Catalog Module', () => {
  let app: Express;

  beforeAll(async () => {
    app = await createApp();
  });

  afterAll(async () => {
    await resetDatabase();
  });

  it('should return a list of items from the CUSTOM catalog (override)', async () => {
    const response = await request(app).get('/api/catalog/items');
    
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      items: [
        { id: 1, name: 'Overridden Item 1' },
        { id: 2, name: 'Overridden Item 2' }
      ],
      source: 'custom'
    });
  });

  it('should return a list of categories from the CORE catalog (fallback)', async () => {
    const response = await request(app).get('/api/catalog/categories');
    
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      categories: [
        { id: 1, name: 'Electronics' },
        { id: 2, name: 'Books' }
      ]
    });
  });

  it('should return CORE items when X-Layer: core header is specified', async () => {
    const response = await request(app)
      .get('/api/catalog/items')
      .set('X-Layer', 'core');
    
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      items: [
        { id: 1, name: 'Item 1' },
        { id: 2, name: 'Item 2' }
      ]
    });
    expect(response.body.source).toBeUndefined();
  });
});
