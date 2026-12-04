import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { validateObjectIds } from '../middleware/validate.js';
import { getChats, getChat, deleteChat, getAllChats } from '../controllers/chatController.js';

const router = express.Router();

router.use(authenticate);

router.get('/', getAllChats);
router.get('/:paperId/sessions', validateObjectIds('paperId'), getChats);
router.get('/:chatId', validateObjectIds('chatId'), getChat);
router.delete('/:chatId', validateObjectIds('chatId'), deleteChat);

export default router;
