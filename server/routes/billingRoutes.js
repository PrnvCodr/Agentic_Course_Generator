const express = require('express');
const { requireAuth } = require('../middlewares/authMiddleware');
const { billingMode, plan, accountStatus, startCheckout, handleWebhook } = require('../billing/passes');

const router = express.Router();

function route(handler) {
  return async (req, res, next) => {
    try {
      res.set('Cache-Control', 'no-store');
      res.json(await handler(req, billingMode()));
    } catch (error) {
      next(error);
    }
  };
}

router.get('/billing/plan', route((_req, mode) => plan(mode)));
router.get('/billing/status', requireAuth, route((req, mode) => accountStatus(req.auth.payload.sub, mode)));
router.post('/billing/refresh', requireAuth, route((req, mode) => accountStatus(req.auth.payload.sub, mode, true)));
router.post('/billing/checkout', requireAuth, route((req, mode) => startCheckout(req.auth.payload.sub, mode)));

async function webhook(req, res, next) {
  try {
    await handleWebhook(billingMode(), req.body, req.get('X-Razorpay-Signature'));
    res.status(204).end();
  } catch (error) {
    next(error);
  }
}

module.exports = { router, webhook };
