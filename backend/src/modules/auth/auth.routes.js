import { Router } from 'express';
import { validate } from '../../middleware/validate.middleware.js';
import { protect } from '../../middleware/auth.middleware.js';
import { registerSchema, loginSchema } from './auth.validation.js';
import { register, login, getMe } from './auth.controller.js';

const router = Router();

router.post('/register', validate(registerSchema, 'body'), register);
router.post('/login', validate(loginSchema, 'body'), login);
router.get('/me', protect, getMe);

export default router;