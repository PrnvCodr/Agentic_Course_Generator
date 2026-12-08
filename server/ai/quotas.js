const mongoose = require('mongoose');
const { createHash } = require('node:crypto');
const { ApiError, aiEnabled, limit } = require('./provider.ts');
const { assertPaidAccess } = require('../billing/passes');

const { withinUserRate } = require('../infra/cache.ts');

const Counter = mongoose.model('AIUsageCounter', new mongoose.Schema({
  _id: String,
  count: Number,
  expiresAt: { type: Date, expires: 0 },
}));

async function consume(id, ceiling, change, expiresAt) {
  try {
    return await Counter.findOneAndUpdate(
      { _id: id, count: { $lte: ceiling - change } },
      { $inc: { count: change }, $setOnInsert: { expiresAt } },
      { upsert: true, new: true, setDefaultsOnInsert: false },
    );
  } catch (err) {
    if (err.code === 11000) {
      return Counter.findOneAndUpdate({ _id: id, count: { $lte: ceiling - change } }, { $inc: { count: change } });
    }
    throw err;
  }
}

async function reserveAI(req, res, next) {
  if (req.demo) return next();
  try {
    if (!aiEnabled() || mongoose.connection.readyState !== 1) {
      throw new ApiError(503, 'ai_disabled', 'Live AI is currently unavailable.');
    }
    await assertPaidAccess(req.auth.payload.sub);
    if (!await withinUserRate(req.auth.payload.sub, limit('AI_USER_REQUESTS_PER_MINUTE', 6, 1, 60))) {
      throw new ApiError(429, 'ai_minute_limit', 'Too many AI requests. Try again in a minute.');
    }
    const date = new Date().toISOString().slice(0, 10);
    const expires = new Date(Date.parse(date) + 2 * 86400000);
    const user = createHash('sha256').update(req.auth.payload.sub).digest('hex');
    const perUser = limit('AI_DAILY_REQUESTS_PER_USER', 12, 1, 1000);
    const global = limit('AI_GLOBAL_DAILY_TOKENS', 250000, 512, 10000000);
    const reserve = limit('MAX_TOKENS_PER_RUN', 10000, 512, 32000);
    if (reserve > global ||
        !await consume(`user:${date}:${user}`, perUser, 1, expires) ||
        !await consume(`global:${date}`, global, reserve, expires)) {
      throw new ApiError(429, 'daily_ai_limit', 'The daily AI limit has been reached. Try again tomorrow (UTC).');
    }
    next();
  } catch (error) {
    next(error);
  }
}

module.exports = { reserveAI };
