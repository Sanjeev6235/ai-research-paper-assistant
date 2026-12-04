import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { aiLimiter } from '../middleware/rateLimit.js';
import { validateBody, validateObjectIds } from '../middleware/validate.js';
import {
  getSummary, getInsights, chatWithPaper, comparePapersEndpoint, generateNotesAI, chatSchema, compareSchema
} from '../controllers/aiController.js';

const router = express.Router();

router.use(authenticate, aiLimiter);

router.post('/compare', validateBody(compareSchema), comparePapersEndpoint);
router.get('/:paperId/summary', validateObjectIds('paperId'), getSummary);
router.get('/:paperId/insights', validateObjectIds('paperId'), getInsights);
router.post('/:paperId/chat', validateObjectIds('paperId'), validateBody(chatSchema), chatWithPaper);
router.post('/:paperId/generate-notes', validateObjectIds('paperId'), generateNotesAI);

export default router;
