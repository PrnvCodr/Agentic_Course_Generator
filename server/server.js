require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const mongoose = require('mongoose');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { startWorker, closeJobs } = require('./infra/jobs.ts');
const { closeCache, warmCache } = require('./infra/cache.ts');
const errorHandler = require('./middlewares/errorHandler');
const billingRoutes = require('./routes/billingRoutes');

const app = express();
app.disable('x-powered-by');
if (process.env.RENDER === 'true') app.set('trust proxy', 1);
app.use(helmet());
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((origin) => origin.trim());
app.use(cors({ origin: (origin, done) => done(null, !origin || allowedOrigins.includes(origin)) }));
app.post('/api/billing/webhook', express.raw({ type: 'application/json', limit: '150kb' }), billingRoutes.webhook);
app.use(express.json({ limit: '150kb' }));

app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.get('/ready', (req, res) => {
  const demoOnly = !process.env.MONGO_URI && process.env.NODE_ENV !== 'production';
  const ready = demoOnly || mongoose.connection.readyState === 1;
  res.set('Cache-Control', 'no-store').status(ready ? 200 : 503).json({ status: ready ? 'ready' : 'database_unavailable' });
});
app.use('/api', rateLimit({
  windowMs: 60_000, limit: 90, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: 'Too many requests. Try again shortly.' },
}));
app.use(['/api/generate-course', '/api/generate-lesson', '/api/tutor', '/api/tts', '/api/courses/:courseId/generation'], rateLimit({
  windowMs: 60_000, limit: 15, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { error: 'Too many AI requests. Try again shortly.' },
}));
app.use('/api', billingRoutes.router);
for (const name of ['course', 'document', 'generation', 'youtube', 'tts', 'progress', 'tutor']) {
  app.use('/api', require(`./routes/${name}Routes`));
}
app.use(errorHandler);

async function start() {
  warmCache();
  const server = app.listen(Number(process.env.PORT || 5000), '0.0.0.0', () => console.info('[API] Listening'));
  let shuttingDown = false;
  let reconnect;
  async function connect() {
    if (!process.env.MONGO_URI) {
      if (process.env.NODE_ENV === 'production') console.warn('[DB] MongoDB is not configured.');
      return;
    }
    try {
      await connectDB();
      console.info('[DB] MongoDB connected');
      if (process.env.WORKER_IN_API === '1') startWorker();
    } catch (error) {
      const category = ['MongoServerSelectionError', 'MongoParseError', 'MongoServerError'].includes(error?.name)
        ? error.name
        : 'connection_error';
      console.error('[DB] Connection unavailable. Retrying.', category);
      if (!shuttingDown) reconnect = setTimeout(connect, 15000);
    }
  }
  void connect();
  async function shutdown() {
    if (shuttingDown) return;
    shuttingDown = true;
    clearTimeout(reconnect);
    const deadline = setTimeout(() => process.exit(1), 25000).unref();
    await new Promise((resolve) => server.close(resolve));
    await closeJobs();
    closeCache();
    await mongoose.disconnect();
    clearTimeout(deadline);
  }
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

if (require.main === module) void start();
module.exports = app;
