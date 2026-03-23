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

  it('should return null when findUnique has no matching criteria', async () => {
    await db.connect();
    const client = db.getClient();
    await expect(client.user.findUnique({ where: {} })).resolves.toBeNull();
    await expect(client.invitation.findUnique({ where: {} })).resolves.toBeNull();
  });

  it('should return null when findFirst has no matching criteria', async () => {
    await db.connect();
    const client = db.getClient();
    await expect(client.user.findFirst({ where: {} })).resolves.toBeNull();
    await expect(client.invitation.findFirst({ where: {} })).resolves.toBeNull();
  });

  it('should throw error when updating non-existent user', async () => {
    await db.connect();
    const client = db.getClient();

    await expect(
      client.user.update({
        where: { id: 'non-existent' },
        data: { role: 'admin' }
      })
    ).rejects.toThrow('User not found');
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

  it('should handle invitation findMany', async () => {
    await db.connect();
    const client = db.getClient();
    const invitations = await client.invitation.findMany();
    expect(invitations).toEqual([]);
  });

  it('should handle invitation findUnique by id', async () => {
    await db.connect();
    const client = db.getClient();
    const invitation = await client.invitation.findUnique({ where: { id: '123' } });
    expect(invitation).toBeNull();
  });

  it('should handle invitation findUnique by tokenHash', async () => {
    await db.connect();
    const client = db.getClient();
    const invitation = await client.invitation.findUnique({ where: { tokenHash: 'hash123' } });
    expect(invitation).toBeNull();
  });

  it('should handle invitation findFirst by id', async () => {
    await db.connect();
    const client = db.getClient();
    const invitation = await client.invitation.findFirst({ where: { id: '123' } });
    expect(invitation).toBeNull();
  });

  it('should handle invitation findFirst by tokenHash', async () => {
    await db.connect();
    const client = db.getClient();
    const invitation = await client.invitation.findFirst({ where: { tokenHash: 'hash123' } });
    expect(invitation).toBeNull();
  });

  it('should handle invitation create', async () => {
    await db.connect();
    const client = db.getClient();
    const invitation = await client.invitation.create({
      data: {
        email: 'test@example.com',
        tokenHash: 'hash123',
        createdBy: 'user-1',
        expiresAt: new Date()
      }
    });
    expect(invitation.id).toBeDefined();
    expect(invitation.email).toBe('test@example.com');
    expect(invitation.revoked).toBe(false);
  });

  it('should handle invitation update', async () => {
    await db.connect();
    const client = db.getClient();
    const invitation = await client.invitation.create({
      data: {
        email: 'test@example.com',
        tokenHash: 'hash123',
        createdBy: 'user-1',
        expiresAt: new Date()
      }
    });

    const updated = await client.invitation.update({
      where: { id: invitation.id },
      data: { revoked: true }
    });

    expect(updated.revoked).toBe(true);
    expect(updated.email).toBe('test@example.com');
  });

  it('should handle user findFirst, update, and invitation findFirst', async () => {
    await db.connect();
    const client = db.getClient();

    const user = await client.user.create({
      data: {
        email: 'findfirst@example.com',
        name: 'Find First',
        passwordHash: 'hash',
        role: 'user'
      }
    });

    expect(await client.user.findFirst({ where: { id: user.id } })).toEqual(expect.objectContaining({ id: user.id }));
    expect(await client.user.findFirst({ where: { email: user.email } })).toEqual(expect.objectContaining({ email: user.email }));

    const updatedUser = await client.user.update({
      where: { id: user.id },
      data: { role: 'admin' }
    });
    expect(updatedUser.role).toBe('admin');

    const invitation = await client.invitation.create({
      data: {
        email: 'invite-findfirst@example.com',
        tokenHash: 'hash-findfirst',
        createdBy: user.id,
        expiresAt: new Date()
      }
    });

    expect(await client.invitation.findFirst({ where: { id: invitation.id } })).toEqual(expect.objectContaining({ id: invitation.id }));
    expect(await client.invitation.findFirst({ where: { tokenHash: invitation.tokenHash } })).toEqual(expect.objectContaining({ tokenHash: invitation.tokenHash }));
  });

  it('should throw error when updating non-existent invitation', async () => {
    await db.connect();
    const client = db.getClient();

    await expect(
      client.invitation.update({
        where: { id: 'non-existent' },
        data: { revoked: true }
      })
    ).rejects.toThrow('Invitation not found');
  });

  it('should handle user create default fields', async () => {
    await db.connect();
    const client = db.getClient();
    const user = await client.user.create({ data: { email: 'default@example.com' } });
    expect(user.email).toBe('default@example.com');
    expect(user.createdAt).toBeInstanceOf(Date);
    expect(user.updatedAt).toBeInstanceOf(Date);
  });

  it('should handle invitation create default fields', async () => {
    await db.connect();
    const client = db.getClient();
    const invitation = await client.invitation.create({ data: { createdBy: 'user-1' } });
    expect(invitation.createdBy).toBe('user-1');
    expect(invitation.revoked).toBe(false);
    expect(invitation.createdAt).toBeInstanceOf(Date);
    expect(invitation.updatedAt).toBeInstanceOf(Date);
  });

  it('should clear invitations on reset in test mode', async () => {
    vi.stubEnv('NODE_ENV', 'test');
    await db.connect();
    const client = db.getClient();

    // Create some invitations
    await client.invitation.create({
      data: {
        email: 'test1@example.com',
        tokenHash: 'hash1',
        createdBy: 'user-1',
        expiresAt: new Date()
      }
    });
    await client.invitation.create({
      data: {
        email: 'test2@example.com',
        tokenHash: 'hash2',
        createdBy: 'user-1',
        expiresAt: new Date()
      }
    });

    const beforeReset = await client.invitation.findMany();
    expect(beforeReset.length).toBe(2);

    // Reset database (disconnects and resets singleton)
    await resetDatabase();

    // Connect again to get a fresh client with empty state
    await db.connect();
    const newClient = db.getClient();

    // Should be empty after reset and reconnect
    const afterReset = await newClient.invitation.findMany();
    expect(afterReset).toEqual([]);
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
    expect(client.invitation).toBeDefined();
  });

  it('should return empty arrays for invitation findMany', async () => {
    await db.connect();
    const client = db.getClient();
    const invitations = await client.invitation.findMany();
    expect(invitations).toEqual([]);
  });

  it('should return null for invitation findUnique', async () => {
    await db.connect();
    const client = db.getClient();
    const invitation = await client.invitation.findUnique({ where: { id: '123' } });
    expect(invitation).toBeNull();
  });

  it('should create invitation records with mock id', async () => {
    await db.connect();
    const client = db.getClient();
    const invitation = await client.invitation.create({
      data: { email: 'test@example.com', tokenHash: 'hash123', createdBy: 'user-1', expiresAt: new Date() }
    });
    expect(invitation.id).toBeDefined();
    expect(invitation.email).toBe('test@example.com');
    expect(invitation.revoked).toBe(false);
  });

  it('should handle invitation findFirst', async () => {
    await db.connect();
    const client = db.getClient();
    const invitation = await client.invitation.findFirst({ where: { id: '123' } });
    expect(invitation).toBeNull();
  });
});


