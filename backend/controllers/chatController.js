import Chat from '../models/Chat.js';
import { notFoundError } from '../utils/httpError.js';

export const getChats = async (req, res) => {
  const chats = await Chat.find({ userId: req.user._id, paperId: req.params.paperId })
    .select('title paperId createdAt updatedAt')
    .sort({ updatedAt: -1 })
    .limit(50);
  res.json({ chats });
};

export const getChat = async (req, res) => {
  const chat = await Chat.findOne({ _id: req.params.chatId, userId: req.user._id });
  if (!chat) throw notFoundError('Chat not found');
  res.json({ chat });
};

export const deleteChat = async (req, res) => {
  const chat = await Chat.findOneAndDelete({ _id: req.params.chatId, userId: req.user._id });
  if (!chat) throw notFoundError('Chat not found');
  res.json({ message: 'Chat deleted' });
};

export const getAllChats = async (req, res) => {
  const chats = await Chat.find({ userId: req.user._id })
    .populate('paperId', 'title')
    .select('title paperId updatedAt')
    .sort({ updatedAt: -1 })
    .limit(20);
  res.json({ chats });
};
