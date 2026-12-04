import mongoose from 'mongoose';
import { env, validateEnv } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';
import { recoverStuckPapers } from './controllers/papersController.js';

try {
  validateEnv();
  await connectDB();
} catch (err) {
  console.error('❌ Startup failed:', err.message);
  process.exit(1);
}

const recovered = await recoverStuckPapers();
if (recovered) console.log(`♻️  Marked ${recovered} interrupted paper(s) as failed`);

const app = createApp();
const server = app.listen(env.PORT, () => {
  console.log(`🚀 Server running on port ${env.PORT} (${env.NODE_ENV})`);
});

// Graceful shutdown: stop accepting connections, let in-flight requests finish, then close DB.
let shuttingDown = false;
const shutdown = (signal) => {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} received — shutting down`);
  const force = setTimeout(() => process.exit(1), 15_000);
  force.unref();
  server.close(async () => {
    await mongoose.disconnect();
    process.exit(0);
  });
  server.closeIdleConnections?.();
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (reason) => console.error('Unhandled rejection:', reason));
