import { Router } from 'express';
import type { Request, Response } from 'express';

const router = Router();

router.get('/items', (req: Request, res: Response) => {
  res.json({
    items: [
      { id: 1, name: 'Overridden Item 1' },
      { id: 2, name: 'Overridden Item 2' }
    ],
    source: 'custom'
  });
});

export default router;
