import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { randomUUID } from 'crypto';
import { env } from '../config/env.js';
import { badRequest } from '../utils/httpError.js';

export const uploadDir = path.resolve(env.UPLOAD_DIR);
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  // Never trust the client-supplied extension or name for the on-disk path.
  filename: (req, file, cb) => cb(null, `${randomUUID()}.pdf`)
});

const fileFilter = (req, file, cb) => {
  const isPdf = file.mimetype === 'application/pdf' && /\.pdf$/i.test(file.originalname);
  cb(isPdf ? null : badRequest('Only PDF files are allowed'), isPdf);
};

export const upload = multer({
  storage,
  fileFilter,
  defParamCharset: 'utf8',
  limits: { fileSize: env.MAX_FILE_SIZE, files: 1, fields: 5 }
});

/** True if the file on disk really starts with the PDF magic bytes. */
export const hasPdfMagic = (filePath) => {
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.alloc(5);
    fs.readSync(fd, buf, 0, 5, 0);
    return buf.toString('latin1') === '%PDF-';
  } finally {
    fs.closeSync(fd);
  }
};
