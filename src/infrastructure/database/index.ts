/**
 * Database Infrastructure - Single Tenant
 *
 * Provides a singleton PrismaClient for the application.
 * Each deployment uses their own DATABASE_URL.
 */

export { db, resetDatabase } from './client.js';
