// Must be imported BEFORE any app module: config/env.js reads process.env at import time.
import os from 'os';
import fs from 'fs';
import path from 'path';
import { startFakeGroq } from './fakeGroq.js';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-that-is-long-enough-for-hs256-signing';
process.env.GROQ_API_KEY = 'test-key';
process.env.MAX_FILE_SIZE = String(300 * 1024);
process.env.AI_RATE_LIMIT_PER_MIN ??= '1000';
process.env.AUTH_RATE_LIMIT_PER_15MIN ??= '1000';
process.env.UPLOAD_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'ra-uploads-'));
process.env.MONGODB_URI = `${process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017'}/ra-test-${process.pid}`;

export const fakeGroq = await startFakeGroq();
process.env.GROQ_BASE_URL = fakeGroq.url;
