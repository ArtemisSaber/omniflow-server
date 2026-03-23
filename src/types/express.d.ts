import './index.d.ts';

declare module 'express' {
  export interface Response {
    validationErrors?: Array<{ path: string; message: string }>;
  }

  export interface Request {
    user?: {
      userId: string;
      role: string;
    };
  }
}
