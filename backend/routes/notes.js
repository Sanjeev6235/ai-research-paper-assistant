import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { validateBody, validateObjectIds } from '../middleware/validate.js';
import {
  getNotes, saveNotes, addHighlight, removeHighlight, notesSchema, highlightSchema
} from '../controllers/notesController.js';

const router = express.Router();

router.use(authenticate);

router.get('/:paperId', validateObjectIds('paperId'), getNotes);
router.put('/:paperId', validateObjectIds('paperId'), validateBody(notesSchema), saveNotes);
router.post('/:paperId/highlights', validateObjectIds('paperId'), validateBody(highlightSchema), addHighlight);
router.delete('/:paperId/highlights/:highlightId', validateObjectIds('paperId', 'highlightId'), removeHighlight);

export default router;
