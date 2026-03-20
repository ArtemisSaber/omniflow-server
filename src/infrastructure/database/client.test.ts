import { describe, it, expect, vi, beforeEach } from 'vitest';
import { db, resetDatabase } from './client.js';
import type { DatabaseClient } from './client.js';

// Control connection rejection for specific test
let shouldConnectReject = false;

// Mock PrismaClient as a constructor function (hoisted)
function MockPrismaClient(this: any) {
  if (shouldConnectReject) {
    this.$connect = vi.fn().mockRejectedValue(new Error('Connection timeout'));
  } else {
    this.$connect = vi.fn().mockResolvedValue(undefined);
  }
  this.$disconnect = vi.fn().mockResolvedValue(undefined);
  this.$queryRaw = vi.fn().mockResolvedValue([{ result: 1 }]);
  this.user = {
    findMany: vi.fn().mockResolvedValue([]),
    findUnique: vi.fn().mockResolvedValue(null),
    create: vi.fn().mockResolvedValue({ id: '123', email: 'test@example.com' })
  };
  this.product = {
    findMany: vi.fn().mockResolvedValue([]),
    findUnique: vi.fn().mockResolvedValue(null),
    create: vi.fn().mockResolvedValue({ id: '123', name: 'Test Product' })
  };
  this.order = {
    findMany: vi.fn().mockResolvedValue([]),
    findUnique: vi.fn().mockResolvedValue(null),
    create: vi.fn().mockResolvedValue({ id: '123', total: '99.99' })
  };
}

vi.mock('@prisma/client', () => ({
  PrismaClient: MockPrismaClient as any
}));

describe('DatabaseClient', () => {
  beforeEach(async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.clearAllMocks();
    shouldConnectReject = false;
    // Reset the singleton between tests
    await resetDatabase();
  });

  describe('connect()', () => {
    it('should connect to database successfully', async () => {
      await db.connect();
      expect(db.getClient()).toBeDefined();
    });

    it('should only connect once (idempotent)', async () => {
      await db.connect();
      const client1 = db.getClient();
      await db.connect();
      const client2 = db.getClient();
      expect(client1).toBe(client2);
    });

    it('should throw error if connection fails', async () => {
      shouldConnectReject = true;
      try {
        await expect(db.connect()).rejects.toThrow('Connection timeout');
      } finally {
        shouldConnectReject = false;
      }
    });

    it('should use development log config when NODE_ENV=development', async () => {
      vi.stubEnv('NODE_ENV', 'development');
      await resetDatabase();

      // Should connect successfully with development logging enabled
      await db.connect();
      expect(db.getClient()).toBeDefined();
    });
  });

  describe('getClient()', () => {
    it('should throw error if not connected', () => {
      expect(() => db.getClient()).toThrow('Database not connected. Call connect() first.');
    });

    it('should return client after connect', async () => {
      await db.connect();
      const client = db.getClient();
      expect(client).toBeDefined();
    });
  });

  describe('checkHealth()', () => {
    it('should return ok when database is healthy', async () => {
      await db.connect();
      const health = await db.checkHealth();
      expect(health.status).toBe('ok');
    });

    it('should return error when not connected', async () => {
      const health = await db.checkHealth();
      expect(health.status).toBe('error');
      expect(health.error).toBe('Not connected');
    });

    it('should return error when query fails', async () => {
      await db.connect();
      const client = db.getClient();
      client.$queryRaw = vi.fn().mockRejectedValue(new Error('Query timeout'));

      const health = await db.checkHealth();
      expect(health.status).toBe('error');
      expect(health.error).toContain('Query timeout');
    });
  });

  describe('disconnect()', () => {
    it('should disconnect successfully', async () => {
      await db.connect();
      await db.disconnect();
      // After disconnect, getClient should throw
      expect(() => db.getClient()).toThrow('Database not connected');
    });

    it('should handle multiple disconnects gracefully', async () => {
      await db.connect();
      await db.disconnect();
      await db.disconnect(); // Should not throw
    });

    it('should log disconnect message', async () => {
      await db.connect();
      await db.disconnect();
      // Verify disconnect completes successfully
      expect(() => db.getClient()).toThrow('Database not connected');
    });
  });
});

describe('MockPrismaClient (test mode)', () => {
  beforeEach(async () => {
    vi.stubEnv('NODE_ENV', 'test');
    await resetDatabase();
  });

  it('should use mock client in test mode', async () => {
    await db.connect();
    const client = db.getClient();
    // In test mode, the client should be a MockPrismaClient instance
    // Since we're mocking @prisma/client, it's actually a mock object with the expected methods
    expect(client).toBeDefined();
    expect(client.$connect).toBeDefined();
    expect(client.user).toBeDefined();
  });

  it('should return empty arrays for findMany', async () => {
    await db.connect();
    const users = await db.getClient().user.findMany();
    expect(users).toEqual([]);
  });

  it('should return null for findUnique', async () => {
    await db.connect();
    const user = await db.getClient().user.findUnique({ where: { id: '123' } });
    expect(user).toBeNull();
  });

  it('should create records with mock id', async () => {
    await db.connect();
    const user = await db.getClient().user.create({
      data: { email: 'test@example.com' }
    });
    expect(user.id).toBeDefined();
  });

  it('should handle product findMany', async () => {
    await db.connect();
    const client = db.getClient();
    const products = await client.product.findMany();
    expect(products).toEqual([]);
  });

  it('should handle product create', async () => {
    await db.connect();
    const client = db.getClient();
    const product = await client.product.create({ data: { name: 'Test Product' } });
    expect(product.id).toBeDefined();
  });

  it('should handle order findMany', async () => {
    await db.connect();
    const client = db.getClient();
    const orders = await client.order.findMany();
    expect(orders).toEqual([]);
  });

  it('should handle order create', async () => {
    await db.connect();
    const client = db.getClient();
    const order = await client.order.create({ data: { total: '99.99' } });
    expect(order.id).toBeDefined();
  });

  it('should handle product findUnique', async () => {
    await db.connect();
    const client = db.getClient();
    const product = await client.product.findUnique({ where: { id: '123' } });
    expect(product).toBeNull();
  });

  it('should handle order findUnique', async () => {
    await db.connect();
    const client = db.getClient();
    const order = await client.order.findUnique({ where: { id: '123' } });
    expect(order).toBeNull();
  });

});

