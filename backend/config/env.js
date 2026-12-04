import dotenv from 'dotenv';

dotenv.config();

const num = (value, fallback) => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

const isProd = process.env.NODE_ENV === 'production';

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  isProd,
  isTest: process.env.NODE_ENV === 'test',
  PORT: num(process.env.PORT, 5000),
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ai-research-assistant',
  JWT_SECRET: process.env.JWT_SECRET || '',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',
  GROQ_API_KEY: process.env.GROQ_API_KEY || '',
  GROQ_MODEL: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
  // Only used by reasoning models (openai/gpt-oss-*): low | medium | high
  GROQ_REASONING_EFFORT: process.env.GROQ_REASONING_EFFORT || 'low',
  GROQ_BASE_URL: process.env.GROQ_BASE_URL || undefined,
  MAX_FILE_SIZE: num(process.env.MAX_FILE_SIZE, 10 * 1024 * 1024),
  UPLOAD_DIR: process.env.UPLOAD_DIR || 'uploads/papers',
  SERVE_FRONTEND: process.env.SERVE_FRONTEND === 'true',
  TRUST_PROXY: process.env.TRUST_PROXY || '',
  AI_RATE_LIMIT_PER_MIN: num(process.env.AI_RATE_LIMIT_PER_MIN, 30),
  AUTH_RATE_LIMIT_PER_15MIN: num(process.env.AUTH_RATE_LIMIT_PER_15MIN, 30)
};

const WEAK_SECRETS = ['your_super_secret_jwt_key_change_this_in_production', 'secret', 'changeme'];

/** Throws on configuration that must never reach production; warns otherwise. */
export const validateEnv = () => {
  const problems = [];
  if (!env.JWT_SECRET) problems.push('JWT_SECRET is required');
  if (isProd) {
    if (env.JWT_SECRET.length < 32) problems.push('JWT_SECRET must be at least 32 characters in production');
    if (WEAK_SECRETS.includes(env.JWT_SECRET)) problems.push('JWT_SECRET is a known placeholder value');
  }
  if (problems.length) {
    throw new Error(`Invalid environment configuration:\n - ${problems.join('\n - ')}`);
  }
  if (!env.GROQ_API_KEY && !env.isTest) {
    console.warn('⚠️  GROQ_API_KEY is not set — AI endpoints will return 503 until it is configured.');
  }
};
