import { Router } from 'express';
import { protect } from '../../middleware/auth.middleware.js';
import { listAlerts, fetchAlertById } from './alert.controller.js';

const router = Router();

router.use(protect); // All alert endpoints require an authenticated analyst
router.get('/', listAlerts);
router.get('/:id', fetchAlertById);

export default router;