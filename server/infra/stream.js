const { publicError } = require('../middlewares/errorHandler');

function verifiedStream(handler) {
  return async (req, res, next) => {
    if (!req.accepts('text/event-stream')) return next();
    const abort = new AbortController();
    const send = (event, payload) => {
      if (!res.destroyed && !res.writableEnded) res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
    };
    res.set({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders();
    const ping = setInterval(() => { if (!res.destroyed) res.write(': keep-alive\n\n'); }, 10000);
    const timeout = setTimeout(() => abort.abort(), 90000);
    res.once('close', () => abort.abort());
    try {
      const result = await handler(req, { signal: abort.signal, status: (agent, detail) => send('status', { agent, detail }) });
      if (result.reply) {
        const parts = result.reply.match(/\S+\s*|\s+/g) ?? [];
        for (let i = 0; i < parts.length; i += 8) send('delta', { text: parts.slice(i, i + 8).join('') });
      }
      send('result', result);
    } catch (error) {
      const payload = abort.signal.aborted
        ? { status: 504, code: 'generation_cancelled', error: 'The request was cancelled or timed out.' }
        : publicError(error);
      send('error', payload);
    } finally {
      clearInterval(ping);
      clearTimeout(timeout);
      res.end();
    }
  };
}
module.exports = { verifiedStream };
