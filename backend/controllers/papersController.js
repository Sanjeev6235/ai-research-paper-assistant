import fs from 'fs';
import path from 'path';
import { PDFParse } from 'pdf-parse';
import { z } from 'zod';
import Paper from '../models/Paper.js';
import Chat from '../models/Chat.js';
import Notes from '../models/Notes.js';
import { uploadDir, hasPdfMagic } from '../middleware/upload.js';
import { HttpError, badRequest, notFoundError } from '../utils/httpError.js';

const MAX_TEXT_CHARS = 2_000_000;
const PARSE_TIMEOUT_MS = 60_000;
const MAX_PAPERS_PER_USER = Number.parseInt(process.env.MAX_PAPERS_PER_USER, 10) || 200;
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const removeFile = (file) => fs.promises.unlink(file).catch(() => {});
const diskPath = (storedName) => path.join(uploadDir, path.basename(storedName));

const withTimeout = (promise, ms, message) => {
  let timer;
  const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(message)), ms); });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
};

const extractPdf = async (buffer) => {
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText({ pageJoiner: '\n\n' });
    return { text: result.text, numpages: result.total };
  } finally {
    await parser.destroy().catch(() => {});
  }
};

export const processPaper = async (paperId, filePath) => {
  try {
    const buffer = await fs.promises.readFile(filePath);
    const pdf = await withTimeout(extractPdf(buffer), PARSE_TIMEOUT_MS, 'PDF processing timed out');
    const text = (pdf.text || '').replace(/\u0000/g, '').trim();

    if (text.length < 100) {
      throw new Error('No readable text found. Scanned/image-only PDFs are not supported.');
    }
    await Paper.findByIdAndUpdate(paperId, {
      extractedText: text.slice(0, MAX_TEXT_CHARS),
      pageCount: pdf.numpages,
      status: 'ready',
      $unset: { processingError: 1 }
    });
  } catch (error) {
    console.error(`Paper ${paperId} processing failed:`, error.message);
    await Paper.findByIdAndUpdate(paperId, { status: 'error', processingError: error.message }).catch(() => {});
  }
};

/** On boot, papers left in "processing" by a crashed/restarted server would spin forever. */
export const recoverStuckPapers = async () => {
  const cutoff = new Date(Date.now() - 5 * 60 * 1000);
  const res = await Paper.updateMany(
    { status: 'processing', createdAt: { $lt: cutoff } },
    { status: 'error', processingError: 'Processing was interrupted. Please re-upload.' }
  );
  return res.modifiedCount;
};

export const uploadPaper = async (req, res) => {
  if (!req.file) throw badRequest('No file uploaded');

  try {
    if (!hasPdfMagic(req.file.path)) throw badRequest('File is not a valid PDF');
    if (await Paper.countDocuments({ userId: req.user._id }) >= MAX_PAPERS_PER_USER) {
      throw new HttpError(403, `Paper limit reached (${MAX_PAPERS_PER_USER}). Delete some papers first.`);
    }
  } catch (err) {
    await removeFile(req.file.path);
    throw err;
  }

  const rawTitle = typeof req.body.title === 'string' ? req.body.title.trim() : '';
  const title = (rawTitle || req.file.originalname.replace(/\.pdf$/i, '')).slice(0, 300) || 'Untitled paper';

  let paper;
  try {
    paper = await Paper.create({
      userId: req.user._id,
      title,
      fileName: req.file.originalname,
      storedName: req.file.filename,
      fileSize: req.file.size,
      status: 'processing'
    });
  } catch (err) {
    await removeFile(req.file.path);
    throw err;
  }

  processPaper(paper._id, req.file.path); // fire-and-forget; errors are handled inside

  res.status(201).json({ message: 'Paper uploaded, processing started', paper });
};

export const getPapers = async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
  const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) : '';

  const query = { userId: req.user._id };
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    query.$or = [{ title: rx }, { tags: rx }];
  }

  const [papers, total] = await Promise.all([
    Paper.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Paper.countDocuments(query)
  ]);

  res.json({ papers, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
};

const findOwned = async (req, select) => {
  const paper = await Paper.findOne({ _id: req.params.id, userId: req.user._id }).select(select || '');
  if (!paper) throw notFoundError('Paper not found');
  return paper;
};

export const getPaper = async (req, res) => {
  res.json({ paper: await findOwned(req) });
};

export const getPaperStatus = async (req, res) => {
  const paper = await findOwned(req, 'status processingError pageCount');
  res.json({ status: paper.status, processingError: paper.processingError, pageCount: paper.pageCount });
};

/** Authenticated PDF download — uploads are never exposed as public static files. */
export const getPaperFile = async (req, res) => {
  const paper = await findOwned(req, '+storedName');
  const file = diskPath(paper.storedName);
  if (!fs.existsSync(file)) throw notFoundError('File not found on server');

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(paper.fileName)}`);
  res.setHeader('Cache-Control', 'private, max-age=300');
  res.sendFile(file);
};

export const deletePaper = async (req, res) => {
  const paper = await findOwned(req, '+storedName');
  await removeFile(diskPath(paper.storedName));
  await Promise.all([
    Chat.deleteMany({ paperId: paper._id, userId: req.user._id }),
    Notes.deleteMany({ paperId: paper._id, userId: req.user._id }),
    paper.deleteOne()
  ]);
  res.json({ message: 'Paper deleted successfully' });
};

export const tagsSchema = z.object({
  tags: z.array(z.string().trim().min(1).max(30)).max(10, 'At most 10 tags')
});

export const updatePaperTags = async (req, res) => {
  const tags = [...new Set(req.body.tags)];
  const paper = await Paper.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    { tags },
    { new: true }
  );
  if (!paper) throw notFoundError('Paper not found');
  res.json({ paper });
};
