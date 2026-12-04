import express from 'express';
import {
  register, login, getMe, updatePreferences, registerSchema, loginSchema, preferencesSchema
} from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { authLimiter } from '../middleware/rateLimit.js';

const router = express.Router();

router.post('/register', authLimiter, validateBody(registerSchema), register);
router.post('/login', authLimiter, validateBody(loginSchema), login);
router.get('/me', authenticate, getMe);
router.patch('/preferences', authenticate, validateBody(preferencesSchema), updatePreferences);

export default router;
