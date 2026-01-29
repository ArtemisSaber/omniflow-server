import { Router } from 'express';
const router = Router();
router.get('/test', (req, res) => res.json({ message: 'gateway-test custom' }));
export default router;
