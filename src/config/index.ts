import { z, type ZodIssue } from 'zod';

/**
 * Server configuration schema.
 * Validates environment variables on startup.
 */
const serverConfigSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  HTTP_PORT: z.preprocess(
    (val) => val === undefined ? undefined : parseInt(val as string, 10),
    z.number().int().positive().optional()
  ),
  HTTPS_PORT: z.preprocess(
    (val) => val === undefined ? undefined : parseInt(val as string, 10),
    z.number().int().positive().optional()
  ),
  JWT_SECRET: z.string().min(1).optional(),
  JWT_EXPIRES_IN: z.string().min(1).default('24h'),
  IAM_ISSUER_URL: z.string().min(1).optional(),
  IAM_AUDIENCE: z.string().min(1).optional(),
  IAM_ALLOWED_ORG: z.string().min(1).optional(),
  IAM_ALLOWED_ROLE: z.string().min(1).optional()
});

/**
 * Parses and validates environment variables.
 * Throws if validation fails.
 */
export function parseEnv(): z.infer<typeof serverConfigSchema> {
  const rawEnv = {
    NODE_ENV: process.env['NODE_ENV'],
    DATABASE_URL: process.env['DATABASE_URL'],
    HTTP_PORT: process.env['HTTP_PORT'],
    HTTPS_PORT: process.env['HTTPS_PORT'],
    JWT_SECRET: process.env['JWT_SECRET'],
    JWT_EXPIRES_IN: process.env['JWT_EXPIRES_IN'],
    IAM_ISSUER_URL: process.env['IAM_ISSUER_URL'],
    IAM_AUDIENCE: process.env['IAM_AUDIENCE'],
    IAM_ALLOWED_ORG: process.env['IAM_ALLOWED_ORG'],
    IAM_ALLOWED_ROLE: process.env['IAM_ALLOWED_ROLE']
  };

  const result = serverConfigSchema.safeParse(rawEnv);

  if (!result.success) {
    const issues = result.error.issues;
    const errors = issues.map((issue: ZodIssue) => ({
      path: issue.path.join('.'),
      message: issue.message
    }));
    throw new Error(
      `Invalid environment configuration:\n${errors.map(e => `  - ${e.path}: ${e.message}`).join('\n')}`
    );
  }

  return result.data;
}

/**
 * Get validated server configuration.
 * Cached after first call.
 */
let cachedConfig: z.infer<typeof serverConfigSchema> | null = null;

export function getConfig(): z.infer<typeof serverConfigSchema> {
  if (!cachedConfig) {
    cachedConfig = parseEnv();
  }
  return cachedConfig;
}
