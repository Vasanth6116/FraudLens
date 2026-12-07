import { Router } from 'express';
import { protect } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { updateInvestigationSchema } from './investigation.service.js';
import { reviewAlert, fetchInvestigation } from './investigation.controller.js';

const router = Router();

router.use(protect);
router.patch('/:alertId', validate(updateInvestigationSchema, 'body'), reviewAlert);
router.get('/:alertId', fetchInvestigation);

export default router;