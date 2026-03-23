import { PrismaClient } from '@prisma/client';
import { logger, serializeError } from '../logger.js';

/**
 * Mock PrismaClient for testing.
 * Provides minimal stubs to avoid requiring a real database.
 */
interface MockUserRecord {
  id: string;
  email: string;
  name?: string | null;
  passwordHash?: string | null;
  role?: string;
  createdAt: Date;
  updatedAt: Date;
}

interface MockInvitationRecord {
  id: string;
  tokenHash?: string;
  email?: string | null;
  createdBy: string;
  usedAt?: Date | null;
  revoked: boolean;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

class MockPrismaClient {
  private users: MockUserRecord[] = [];
  private invitations: MockInvitationRecord[] = [];

  async $connect(): Promise<void> {
    // do nothing
  }

  async $disconnect(): Promise<void> {
    // do nothing
  }

  async $queryRaw<T = unknown>(): Promise<T[]> {
    return [] as T[];
  }

  user = {
    findMany: async (): Promise<MockUserRecord[]> => [...this.users],
    findUnique: async ({ where }: { where: { id?: string; email?: string } }): Promise<MockUserRecord | null> => {
      if (where.id) {
        return this.users.find(user => user.id === where.id) ?? null;
      }
      if (where.email) {
        return this.users.find(user => user.email === where.email) ?? null;
      }
      return null;
    },
    findFirst: async ({ where }: { where: { id?: string; email?: string } }): Promise<MockUserRecord | null> => {
      if (where.id) {
        return this.users.find(user => user.id === where.id) ?? null;
      }
      if (where.email) {
        return this.users.find(user => user.email === where.email) ?? null;
      }
      return null;
    },
    create: async ({ data }: { data: Partial<MockUserRecord> }): Promise<MockUserRecord> => {
      const user: MockUserRecord = {
        id: `mock-user-${this.users.length + 1}`,
        email: data.email ?? '',
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data
      };
      this.users.push(user);
      return user;
    },
    update: async ({ where, data }: { where: { id: string }; data: Partial<MockUserRecord> }): Promise<MockUserRecord> => {
      const user = this.users.find(entry => entry.id === where.id);
      if (!user) {
        throw new Error('User not found');
      }
      Object.assign(user, data, { updatedAt: new Date() });
      return user;
    }
  };
  product = {
    findMany: async () => [],
    findUnique: async () => null,
    create: async () => ({ id: 'mock-id' })
  };
  order = {
    findMany: async () => [],
    findUnique: async () => null,
    create: async () => ({ id: 'mock-id' })
  };
  invitation = {
    findMany: async (): Promise<MockInvitationRecord[]> => [...this.invitations],
    findUnique: async ({ where }: { where: { id?: string; tokenHash?: string } }): Promise<MockInvitationRecord | null> => {
      if (where.id) {
        return this.invitations.find(invitation => invitation.id === where.id) ?? null;
      }
      if (where.tokenHash) {
        return this.invitations.find(invitation => invitation.tokenHash === where.tokenHash) ?? null;
      }
      return null;
    },
    findFirst: async ({ where }: { where: { id?: string; tokenHash?: string } }): Promise<MockInvitationRecord | null> => {
      if (where.id) {
        return this.invitations.find(invitation => invitation.id === where.id) ?? null;
      }
      if (where.tokenHash) {
        return this.invitations.find(invitation => invitation.tokenHash === where.tokenHash) ?? null;
      }
      return null;
    },
    create: async ({ data }: { data: Partial<MockInvitationRecord> }): Promise<MockInvitationRecord> => {
      const invitation: MockInvitationRecord = {
        id: `mock-invitation-${this.invitations.length + 1}`,
        createdBy: '',
        revoked: false,
        expiresAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
        ...data
      };
      this.invitations.push(invitation);
      return invitation;
    },
    update: async ({ where, data }: { where: { id: string }; data: Partial<MockInvitationRecord> }): Promise<MockInvitationRecord> => {
      const invitation = this.invitations.find(entry => entry.id === where.id);
      if (!invitation) {
        throw new Error('Invitation not found');
      }
      Object.assign(invitation, data, { updatedAt: new Date() });
      return invitation;
    }
  };
}

export type { MockUserRecord, MockInvitationRecord };
export { MockPrismaClient };

/**
 * Database client singleton.
 *
 * Simple wrapper around PrismaClient that:
 * - Connects on initialization
 * - Exposes the client for use in modules
 * - Handles graceful shutdown
 * - Automatically uses mock in test mode
 */
class DatabaseClient {
  private prisma: PrismaClient | MockPrismaClient | null = null;
  private isConnected = false;

  async connect(): Promise<void> {
    if (this.isConnected) {
      return;
    }

    // In test mode, use mock to avoid requiring DATABASE_URL
    if (process.env['NODE_ENV'] === 'test') {
      this.prisma = new MockPrismaClient();
      this.isConnected = true;
      logger.debug('Using mock database client (test mode)');
      return;
    }

    this.prisma = new PrismaClient({
      log: process.env['NODE_ENV'] === 'development' ? ['query', 'error', 'warn'] : ['error']
    });

    try {
      await this.prisma.$connect();
      this.isConnected = true;
      logger.info('Database connected successfully');
    } catch (error) {
      logger.error(
        { error: serializeError(error) },
        'Database connection failed'
      );
      throw error;
    }
  }

  /**
   * Get the Prisma client instance.
   * Must call connect() first.
   */
  getClient(): PrismaClient | MockPrismaClient {
    if (!this.prisma) {
      throw new Error('Database not connected. Call connect() first.');
    }
    return this.prisma;
  }

  /**
   * Check database health.
   */
  async checkHealth(): Promise<{ status: 'ok' | 'error'; error?: string }> {
    try {
      if (!this.prisma) {
        return { status: 'error', error: 'Not connected' };
      }
      // Simple health check query
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: 'ok' };
    } catch (error) {
      return { status: 'error', error: String(error) };
    }
  }

  /**
   * Disconnect from database.
   * Call during graceful shutdown.
   */
  async disconnect(): Promise<void> {
    if (this.prisma) {
      await this.prisma.$disconnect();
      this.prisma = null;
      this.isConnected = false;
      logger.info('Database disconnected');
    }
  }

  /**
   * Test-only: reset internal state without creating new instance
   */
  _reset(): void {
    this.prisma = null;
    this.isConnected = false;
  }
}

// Singleton instance
const dbClient = new DatabaseClient();

export { dbClient as db };

/**
 * Reset the database client singleton (for testing only).
 * This clears the internal state so tests can start fresh.
 * Uses a unique identifier to replace the singleton instance.
 */
export async function resetDatabase() {
  // Disconnect if connected
  if (dbClient['isConnected']) {
    await dbClient.disconnect();
  }
  // We need to reset the singleton by replacing its internal state
  // Since we can't reassign the const, we'll use a mutable object pattern
  // Add a special test-only method to reset internal state
  if (typeof dbClient._reset === 'function') {
    dbClient._reset();
  }
}
