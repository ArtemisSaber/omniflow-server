# Database Infrastructure

Simple single-tenant database layer using Prisma ORM.

## Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Database

Create a `.env` file with your database connection:

```bash
cp .env.example .env
```

Set `DATABASE_URL` to your PostgreSQL or Amazon Aurora database.

Example:
```
DATABASE_URL=postgresql://user:password@aurora-cluster.endpoint.rds.amazonaws.com:5432/omniflow
```

### 3. Initialize Database

Generate Prisma Client and push schema:

```bash
npm run db:generate
npm run db:push
```

Or use migrations (recommended for production):

```bash
npx prisma migrate dev --name init
```

### 4. Start Server

```bash
npm run dev
```

## Usage in Modules

Access the database via the singleton client:

```typescript
import { db } from '@/infrastructure/database';

// In your route handler
export default async (req, res) => {
  const users = await db.getClient().user.findMany();
  res.json(users);
};
```

The `db` singleton is already connected during app startup.

### Accessing in Express Routes

Alternatively, the database is also available on `app.locals.db`:

```typescript
// Inside any route after middleware
const prisma = req.app.locals.db.getClient();
```

## Schema Management

The Prisma schema is in `prisma/schema.prisma`. To modify the database:

1. Update the schema file
2. Generate a migration:
   ```bash
   npx prisma migrate dev --name add_new_field
   ```
3. Commit the migration file in `prisma/migrations/`

### Pushing Changes Without Migrations (Development)

For quick iteration, you can push schema changes directly:

```bash
npm run db:push
```

**Warning**: This does not track migrations and may cause data loss. Use only in development.

## Health Check

Endpoint: `GET /api/health/db`

Response:
```json
{
  "status": "ok"
}
```

## Production Deployment

### Environment Variables

Ensure these are set in your production environment:

- `DATABASE_URL` - Full connection string to your Aurora/PostgreSQL database
- `NODE_ENV=production`
- Optional: Enable SSL with `?sslmode=require` in the URL

### Migrations

Apply migrations during deployment:

```bash
npx prisma migrate deploy
```

This runs all pending migrations in a transaction-safe way.

### Connection Pooling

Prisma automatically manages a connection pool. Configure pool size in the schema:

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
  // Add connection limit in the URL or through pool config
}
```

For high-load applications, adjust `max` pool size via Prisma Client configuration in `client.ts`:

```typescript
new PrismaClient({
  datasources: { db: { url } },
  // Pool configuration (default based on CPU count)
  // See: https://www.prisma.io/docs/concepts/components/prisma-client/connection-handling#connection-pool
});
```

### Aurora Specifics

- Use the **cluster endpoint** for automatic failover
- Enable SSL (Aurora requires it): `DATABASE_URL=postgresql://.../?sslmode=require`
- IAM authentication is supported but requires additional setup

## Testing

### Mocking Prisma Client

Use Vitest mocking:

```typescript
import { vi } from 'vitest';
import { PrismaClient } from '@prisma/client';

vi.mock('@prisma/client', () => ({
  PrismaClient: vi.fn().mockImplementation(() => ({
    user: {
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn()
    },
    $connect: vi.fn(),
    $disconnect: vi.fn()
  }))
}));
```

### Integration Tests with SQLite

For fast isolated tests, use SQLite in-memory:

```typescript
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: 'file:memory:'
    }
  }
});

// Before tests, push schema to SQLite
await prisma.$executeRaw`...`;
```

Note: SQLite has different SQL dialect. For full PostgreSQL compatibility, use a test database instead.

## Troubleshooting

### "Cannot find module '@prisma/client'"

Run `npm run db:generate` to generate the Prisma Client.

### "Environment variable DATABASE_URL is not set"

Make sure `.env` file exists and contains `DATABASE_URL`, or set it in your shell.

### "Too many connections"

Reduce Prisma's pool size or use a connection pooler like PgBouncer. In `client.ts`:

```typescript
new PrismaClient({
  datasources: { db: { url } },
  // Default: 4 + (pool_size from datasource)
  // You can set pool_size in connection string: ?pool_size=5
});
```

### Migration conflicts

If multiple developers are creating migrations, ensure migration filenames are unique (timestamp-based). Prisma handles this automatically.

## Files

- `src/infrastructure/database/client.ts` - Singleton database client
- `prisma/schema.prisma` - Data model definition
- `prisma/migrations/` - Migration history (committed to git)
- `.env.example` - Environment template
