require('dotenv').config();
const mongoose = require('mongoose');
const connect = require('./config/db');
const { queueEnabled, startWorker, closeJobs } = require('./infra/jobs.ts');
const { closeCache } = require('./infra/cache.ts');

async function main() {
  if (!queueEnabled() || !process.env.MONGO_URI) throw new Error('Worker configuration is incomplete.');
  await connect();
  startWorker();
  async function close() {
    await closeJobs();
    closeCache();
    await mongoose.disconnect();
  }
  process.once('SIGTERM', close);
  process.once('SIGINT', close);
}
main().catch(() => {
  console.error('[Jobs] Worker startup failed.');
  process.exitCode = 1;
});
