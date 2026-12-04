import { z } from 'zod';
import mongoose from 'mongoose';
import Paper from '../models/Paper.js';
import Chat from '../models/Chat.js';
import Notes from '../models/Notes.js';
import {
  generateSummary, extractInsights, streamAnswer, generateAINotes, comparePapers, mapProviderError
} from '../services/groqService.js';
import { badRequest, HttpError, notFoundError } from '../utils/httpError.js';

const MAX_MESSAGES_PER_CHAT = 200;
const flag = (v) => v === true || v === 'true';

const loadReadyPaper = async (req) => {
  const paper = await Paper.findOne({ _id: req.params.paperId, userId: req.user._id }).select('+extractedText');
  if (!paper) throw notFoundError('Paper not found');
  if (paper.status === 'error') throw badRequest(paper.processingError || 'Paper could not be processed');
  if (paper.status !== 'ready') throw badRequest('Paper still processing');
  return paper;
};

// GET /api/ai/:paperId/summary?eli5=true&refresh=true
export const getSummary = async (req, res) => {
  const paper = await loadReadyPaper(req);
  const eli5 = flag(req.query.eli5);
  const refresh = flag(req.query.refresh);
  const field = eli5 ? 'summaryEli5' : 'summary';

  if (!refresh && paper[field]?.short) {
    return res.json({ summary: paper[field], cached: true });
  }

  const summary = await generateSummary(paper.extractedText, eli5);
  paper[field] = { ...summary, generatedAt: new Date() };
  await paper.save();
  res.json({ summary: paper[field], cached: false });
};

// GET /api/ai/:paperId/insights?refresh=true
export const getInsights = async (req, res) => {
  const paper = await loadReadyPaper(req);

  if (!flag(req.query.refresh) && paper.insights?.contributions?.length) {
    return res.json({ insights: paper.insights, cached: true });
  }

  const insights = await extractInsights(paper.extractedText);
  paper.insights = { ...insights, generatedAt: new Date() };
  await paper.save();
  res.json({ insights: paper.insights, cached: false });
};

export const chatSchema = z.object({
  question: z.string().trim().min(1, 'Question is required').max(2000, 'Question is too long (max 2000 characters)'),
  chatId: z.string().refine((v) => mongoose.isValidObjectId(v), 'Invalid chatId').optional().nullable(),
  eli5: z.union([z.boolean(), z.enum(['true', 'false'])]).optional()
});

const sse = (res, payload) => res.write(`data: ${JSON.stringify(payload)}\n\n`);

// POST /api/ai/:paperId/chat  (Server-Sent Events)
export const chatWithPaper = async (req, res) => {
  const { question, chatId, eli5 } = req.body;
  const paper = await loadReadyPaper(req);

  let chat = chatId
    ? await Chat.findOne({ _id: chatId, userId: req.user._id, paperId: paper._id })
    : null;
  if (chatId && !chat) throw notFoundError('Chat not found');
  if (chat && chat.messages.length >= MAX_MESSAGES_PER_CHAT) {
    throw badRequest('This chat has reached its message limit. Please start a new chat.');
  }
  // Built in memory; only persisted after a successful answer so failures leave no orphan chats.
  chat ??= new Chat({ userId: req.user._id, paperId: paper._id, title: question.slice(0, 50), messages: [] });

  const history = chat.messages.map((m) => ({ role: m.role, content: m.content }));

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // disable nginx buffering
  res.flushHeaders();
  sse(res, { type: 'chatId', chatId: chat._id });

  // Stop paying for tokens if the browser goes away mid-answer.
  const abort = new AbortController();
  res.on('close', () => { if (!res.writableEnded) abort.abort(); });

  try {
    const result = await streamAnswer(
      question, paper.extractedText, history, flag(eli5),
      (chunk) => sse(res, { type: 'chunk', content: chunk }),
      abort.signal
    );
    if (abort.signal.aborted) return;
    if (!result.content.trim()) throw new HttpError(502, 'The AI returned an empty answer. Please retry.');

    chat.messages.push({ role: 'user', content: question });
    chat.messages.push({ role: 'assistant', content: result.content, sources: result.sources });
    await chat.save();

    sse(res, { type: 'done', sources: result.sources, chatId: chat._id });
    res.end();
  } catch (err) {
    if (abort.signal.aborted) return;
    const safe = mapProviderError(err);
    sse(res, { type: 'error', message: safe.message || 'Something went wrong' });
    res.end();
  }
};

export const compareSchema = z.object({
  paper1Id: z.string().refine((v) => mongoose.isValidObjectId(v), 'Invalid paper1Id'),
  paper2Id: z.string().refine((v) => mongoose.isValidObjectId(v), 'Invalid paper2Id')
}).refine((v) => v.paper1Id !== v.paper2Id, 'Select two different papers');

// POST /api/ai/compare
export const comparePapersEndpoint = async (req, res) => {
  const { paper1Id, paper2Id } = req.body;
  const [paper1, paper2] = await Promise.all([
    Paper.findOne({ _id: paper1Id, userId: req.user._id }).select('+extractedText'),
    Paper.findOne({ _id: paper2Id, userId: req.user._id }).select('+extractedText')
  ]);
  if (!paper1 || !paper2) throw notFoundError('One or both papers not found');
  if (paper1.status !== 'ready' || paper2.status !== 'ready') throw badRequest('Both papers must finish processing first');

  const comparison = await comparePapers(paper1.extractedText, paper2.extractedText, paper1.title, paper2.title);
  res.json({ comparison, paper1: { title: paper1.title }, paper2: { title: paper2.title } });
};

// POST /api/ai/:paperId/generate-notes
export const generateNotesAI = async (req, res) => {
  const paper = await loadReadyPaper(req);
  const aiNotes = await generateAINotes(paper.extractedText);

  await Notes.findOneAndUpdate(
    { userId: req.user._id, paperId: paper._id },
    { $set: { aiNotes: { content: aiNotes, generatedAt: new Date() } } },
    { upsert: true }
  );
  res.json({ aiNotes });
};
