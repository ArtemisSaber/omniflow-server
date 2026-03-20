import { PrismaClient } from '@prisma/client';
import { logger, serializeError } from '../logger.js';

/**
 * Mock PrismaClient for testing.
 * Provides minimal stubs to avoid requiring a real database.
 */
class MockPrismaClient {
  async $connect(): Promise<void> {
    // do nothing
  }

  async $disconnect(): Promise<void> {
    // do nothing
  }

  async $queryRaw<T = unknown>(): Promise<T[]> {
    return [] as T[];
  }

  // Add stubs for each model as needed
  user = {
    findMany: async () => [],
    findUnique: async () => null,
    create: async () => ({ id: 'mock-id' })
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
}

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
