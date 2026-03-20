import { Router, Request, Response } from 'express';

const router = Router();

// Custom override - only items, categories falls back to core
router.get('/items', (_req: Request, res: Response) => {
  res.json({
    items: [
      { id: 1, name: 'Overridden Item 1' },
      { id: 2, name: 'Overridden Item 2' }
    ],
    source: 'custom'
  });
});

export default router;
