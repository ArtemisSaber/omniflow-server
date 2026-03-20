import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Router } from 'express';
import { createDispatcher } from './gateway.routes.js';

describe('Dispatcher Middleware Branches', () => {
  let mockCoreRouter: any;
  let mockCustomRouter: any;
  let mockReq: any;
  let mockRes: any;
  let mockNext: vi.Mock;

  beforeEach(() => {
    mockCoreRouter = vi.fn((req, res, next) => next());
    mockCustomRouter = vi.fn((req, res, cb) => cb(null));
    mockReq = { headers: {} };
    mockRes = {};
    mockNext = vi.fn();
  });

  it('should use core when x-layer=core header present', () => {
    mockReq.headers['x-layer'] = 'core';
    const dispatcher = createDispatcher(mockCoreRouter, mockCustomRouter);
    dispatcher(mockReq, mockRes, mockNext);

    expect(mockCoreRouter).toHaveBeenCalled();
    expect(mockCustomRouter).not.toHaveBeenCalled();
  });

  it('should try custom first when x-layer not core', () => {
    mockReq.headers['x-layer'] = undefined;
    const dispatcher = createDispatcher(mockCoreRouter, mockCustomRouter);
    dispatcher(mockReq, mockRes, mockNext);

    expect(mockCustomRouter).toHaveBeenCalled();
    // custom calls core in its callback
    expect(mockCoreRouter).toHaveBeenCalled();
  });

  it('should call next with error when custom has error', () => {
    mockReq.headers['x-layer'] = undefined;
    mockCustomRouter = vi.fn((req, res, cb) => cb(new Error('custom error')));
    const dispatcher = createDispatcher(mockCoreRouter, mockCustomRouter);
    dispatcher(mockReq, mockRes, mockNext);

    expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
  });

  it('should use only core when custom does not exist', () => {
    mockReq.headers['x-layer'] = undefined;
    const coreWithoutNext = vi.fn((req, res, next) => {});
    const dispatcher = createDispatcher(coreWithoutNext, null);
    dispatcher(mockReq, mockRes, mockNext);

    expect(coreWithoutNext).toHaveBeenCalled();
    expect(mockNext).not.toHaveBeenCalled();
  });

  it('should handle case with only custom (no core)', () => {
    mockReq.headers['x-layer'] = undefined;
    const dispatcher = createDispatcher(null, mockCustomRouter);
    dispatcher(mockReq, mockRes, mockNext);

    expect(mockCustomRouter).toHaveBeenCalled();
    expect(mockNext).toHaveBeenCalled(); // custom calls next without core
  });
});
