import { z, type ZodIssue } from 'zod';

/**
 * Server configuration schema.
 * Validates environment variables on startup.
 */
const serverConfigSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  HTTP_PORT: z.preprocess(
    (val) => parseInt(z.string().parse(val), 10),
    z.number().int().positive().optional()
  ),
  HTTPS_PORT: z.preprocess(
    (val) => parseInt(z.string().parse(val), 10),
    z.number().int().positive().optional()
  )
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
    HTTPS_PORT: process.env['HTTPS_PORT']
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
