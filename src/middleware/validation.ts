import { Request, Response, NextFunction } from 'express';
import { z, type ZodIssue } from 'zod';

/**
 * Validation error class that provides structured error information.
 */
export class ValidationError extends Error {
  constructor(
    message: string,
    public validationErrors: z.ZodError | null = null
  ) {
    super(message);
    this.name = 'ValidationError';
  }
}

/**
 * Creates a validation middleware for a given Zod schema.
 * Validates the request body and passes errors to the error handler.
 *
 * @param schema - Zod schema to validate against
 * @returns Express middleware function
 */
export function validate(schema: z.ZodSchema) {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      schema.parse(req.body);
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        const zodIssues = error.issues;
        const formattedErrors: Array<{ path: string; message: string }> = zodIssues.map((issue: ZodIssue) => ({
          path: issue.path.join('.'),
          message: issue.message
        }));
        const validationError = new ValidationError(
          'Request validation failed',
          error
        );
        // Attach errors to response for error handler
        (res as Response).validationErrors = formattedErrors;
        return next(validationError);
      }
      // Non-Zod errors should be passed to error handler as-is
      next(error);
    }
  };
}

/**
 * Creates a validation middleware that validates a specific property
 * rather than the entire body. Useful for query params, params, etc.
 *
 * @param schema - Zod schema to validate against
 * @param source - Where to get data from ('body', 'query', 'params')
 * @param key - Optional specific key to validate (validates entire source if omitted)
 */
export function validateProperty(
  schema: z.ZodSchema,
  source: 'body' | 'query' | 'params',
  key?: string
) {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const sourceData = req[source];
      if (!sourceData) {
        return next(new ValidationError(`Missing ${source}${key ? ` key: ${key}` : ''}`));
      }
      const data = key ? (sourceData as Record<string, unknown>)[key] : sourceData;
      if (!data) {
        return next(new ValidationError(`Missing ${source}${key ? ` key: ${key}` : ''}`));
      }
      schema.parse(data);
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        const zodIssues = error.issues;
        const formattedErrors: Array<{ path: string; message: string }> = zodIssues.map((issue: ZodIssue) => ({
          path: issue.path.join('.'),
          message: issue.message
        }));
        const validationError = new ValidationError(
          `${source}${key ? `[${key}]` : ''} validation failed`,
          error
        );
        (res as Response).validationErrors = formattedErrors;
        return next(validationError);
      }
      next(error);
    }
  };
}
