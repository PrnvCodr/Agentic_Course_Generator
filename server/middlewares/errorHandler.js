const { ApiError } = require('../ai/provider.ts');

function publicError(err) {
  if (err instanceof ApiError) return { status: err.status, error: err.message, code: err.code };
  if (err.status === 401 || err.status === 403) return { status: err.status, error: 'Sign in with an authorized account.' };
  if (err.status === 413) return { status: 413, error: 'The request was too large.' };
  if (err.status === 400 || err.name === 'CastError') return { status: 400, error: 'Invalid request.' };
  return { status: 500, error: 'An unexpected error occurred.' };
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  const { status, error, code } = publicError(err);
  if (status === 500) console.error('[API] Unexpected request failure');
  res.status(status).json({ error, code });
}

module.exports = errorHandler;
module.exports.publicError = publicError;
