import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { initFirebase } from './config/firebase.js';
import { createApp } from './app.js';
import { startScheduler } from './jobs/scheduler.js';

async function main() {
  await connectDB();
  initFirebase();
  const app = createApp();
  app.listen(env.PORT, () => {
    console.log(`[server] FinAura API listening on :${env.PORT} (${env.NODE_ENV})`);
    if (env.AUTH_DEV_MODE) console.log('[server] ⚠ Local development auth mode is ON (never enabled in production)');
  });
  startScheduler();
}

main().catch((err) => {
  console.error('[server] failed to start:', err.message);
  process.exit(1);
});
