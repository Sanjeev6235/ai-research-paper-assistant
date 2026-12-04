import { z } from 'zod';
import Notes from '../models/Notes.js';
import Paper from '../models/Paper.js';
import { notFoundError, badRequest } from '../utils/httpError.js';

const MAX_HIGHLIGHTS = 500;

export const notesSchema = z.object({ content: z.string().max(100_000, 'Notes are too long (max 100,000 characters)') });

export const highlightSchema = z.object({
  text: z.string().trim().min(1, 'Highlight text is required').max(2000),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Invalid color').optional(),
  pageNumber: z.number().int().min(1).max(10_000).optional(),
  position: z.object({
    x: z.number(), y: z.number(), width: z.number(), height: z.number()
  }).optional()
});

const assertOwnsPaper = async (req) => {
  if (!(await Paper.exists({ _id: req.params.paperId, userId: req.user._id }))) {
    throw notFoundError('Paper not found');
  }
};

export const getNotes = async (req, res) => {
  await assertOwnsPaper(req);
  const notes = await Notes.findOne({ userId: req.user._id, paperId: req.params.paperId });
  res.json({ notes: notes || null });
};

export const saveNotes = async (req, res) => {
  await assertOwnsPaper(req);
  const notes = await Notes.findOneAndUpdate(
    { userId: req.user._id, paperId: req.params.paperId },
    { $set: { content: req.body.content } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  res.json({ notes });
};

export const addHighlight = async (req, res) => {
  await assertOwnsPaper(req);
  const existing = await Notes.findOne({ userId: req.user._id, paperId: req.params.paperId }).select('highlights');
  if ((existing?.highlights?.length || 0) >= MAX_HIGHLIGHTS) throw badRequest('Highlight limit reached');

  const notes = await Notes.findOneAndUpdate(
    { userId: req.user._id, paperId: req.params.paperId },
    { $push: { highlights: req.body } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  res.status(201).json({ highlights: notes.highlights });
};

export const removeHighlight = async (req, res) => {
  const notes = await Notes.findOneAndUpdate(
    { userId: req.user._id, paperId: req.params.paperId },
    { $pull: { highlights: { _id: req.params.highlightId } } },
    { new: true }
  );
  res.json({ highlights: notes?.highlights || [] });
};
