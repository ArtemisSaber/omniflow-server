import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import createApp from '../../app.js';
import type { Express } from 'express';

describe('Catalog Module', () => {
  let app: Express;

  beforeAll(async () => {
    app = await createApp();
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
});
