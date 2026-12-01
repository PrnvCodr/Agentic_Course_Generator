const { auth } = require('express-oauth2-jwt-bearer');

function verifyAuth(req, res, next) {
  const issuerBaseURL = process.env.AUTH0_ISSUER_BASE_URL;
  const audience = process.env.AUTH0_AUDIENCE;
  if (!issuerBaseURL || !audience) return res.status(401).json({ error: 'Sign in to use private features.' });
  return jwtMiddleware(issuerBaseURL, audience)(req, res, (err) => {
    if (err) return next(err);
    if (!req.auth?.payload?.sub) return res.status(401).json({ error: 'Sign in to continue.' });
    next();
  });
}

let configured;
let verifier;
function jwtMiddleware(issuerBaseURL, audience) {
  const key = JSON.stringify([issuerBaseURL, audience]);
  if (configured !== key) {
    verifier = auth({ issuerBaseURL, audience, tokenSigningAlg: 'RS256' });
    configured = key;
  }
  return verifier;
}

function demoOrAuth(req, res, next) {
  if (req.get('X-Demo-Mode') === '1') {
    req.demo = true;
    return next();
  }
  return verifyAuth(req, res, next);
}

module.exports = { requireAuth: verifyAuth, demoOrAuth };
