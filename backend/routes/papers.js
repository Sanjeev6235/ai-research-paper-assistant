import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';
import { validateBody, validateObjectIds } from '../middleware/validate.js';
import {
  uploadPaper, getPapers, getPaper, getPaperStatus, getPaperFile, deletePaper, updatePaperTags, tagsSchema
} from '../controllers/papersController.js';

const router = express.Router();

router.use(authenticate);
router.param('id', (req, res, next) => validateObjectIds('id')(req, res, next));

router.get('/', getPapers);
router.post('/', upload.single('pdf'), uploadPaper);
router.get('/:id', getPaper);
router.get('/:id/status', getPaperStatus);
router.get('/:id/file', getPaperFile);
router.delete('/:id', deletePaper);
router.patch('/:id/tags', validateBody(tagsSchema), updatePaperTags);

export default router;
