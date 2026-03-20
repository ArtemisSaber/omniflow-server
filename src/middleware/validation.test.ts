import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { validate, validateProperty, ValidationError } from './validation.js';

describe('validation middleware', () => {
  it('validates the request body successfully', () => {
    const schema = z.object({ name: z.string() });
    const middleware = validate(schema);
    const next = vi.fn();
    const req = { body: { name: 'Alice' } } as any;
    const res = {} as any;

    middleware(req, res, next);

    expect(next).toHaveBeenCalledWith();
    expect(res.validationErrors).toBeUndefined();
  });

  it('returns a ValidationError for invalid request body', () => {
    const schema = z.object({ name: z.string() });
    const middleware = validate(schema);
    const next = vi.fn();
    const req = { body: {} } as any;
    const res = {} as any;

    middleware(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.any(ValidationError));
    expect(res.validationErrors).toEqual([
      {
        path: 'name',
        message: 'Invalid input: expected string, received undefined',
      },
    ]);
  });

  it('passes non-Zod errors through unchanged', () => {
    const schema = {
      parse: vi.fn(() => {
        throw new Error('unexpected');
      }),
    } as any;
    const middleware = validate(schema);
    const next = vi.fn();
    const req = { body: { name: 'Alice' } } as any;
    const res = {} as any;

    middleware(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ message: 'unexpected' }));
  });

  it('validates a property successfully', () => {
    const schema = z.string().uuid();
    const middleware = validateProperty(schema, 'params', 'id');
    const next = vi.fn();
    const req = { params: { id: '123e4567-e89b-12d3-a456-426614174000' } } as any;
    const res = {} as any;

    middleware(req, res, next);

    expect(next).toHaveBeenCalledWith();
  });

  it('returns an error when the source is missing', () => {
    const schema = z.string();
    const middleware = validateProperty(schema, 'query', 'id');
    const next = vi.fn();
    const req = { query: undefined } as any;
    const res = {} as any;

    middleware(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.any(ValidationError));
    expect((next.mock.calls[0][0] as ValidationError).message).toBe('Missing query key: id');
  });

  it('returns an error when the keyed value is missing', () => {
    const schema = z.string();
    const middleware = validateProperty(schema, 'body', 'id');
    const next = vi.fn();
    const req = { body: { other: 'value' } } as any;
    const res = {} as any;

    middleware(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.any(ValidationError));
    expect((next.mock.calls[0][0] as ValidationError).message).toBe('Missing body key: id');
  });

  it('returns a ValidationError for invalid keyed data', () => {
    const schema = z.string().min(3);
    const middleware = validateProperty(schema, 'body', 'id');
    const next = vi.fn();
    const req = { body: { id: 'ab' } } as any;
    const res = {} as any;

    middleware(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.any(ValidationError));
    expect((res as any).validationErrors).toEqual([
      {
        path: '',
        message: 'Too small: expected string to have >=3 characters',
      },
    ]);
  });

  it('passes non-Zod property errors through unchanged', () => {
    const schema = {
      parse: vi.fn(() => {
        throw new Error('property error');
      }),
    } as any;
    const middleware = validateProperty(schema, 'query');
    const next = vi.fn();
    const req = { query: { id: '1' } } as any;
    const res = {} as any;

    middleware(req, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ message: 'property error' }));
  });
});
