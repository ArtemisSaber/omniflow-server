import { Router, Request, Response } from 'express';

const router = Router();
router.get('/test', (_req: Request, res: Response) => res.json({ message: 'gateway-test custom' }));
export default router;
