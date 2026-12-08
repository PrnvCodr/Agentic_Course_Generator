const { createHash, createHmac, randomUUID, timingSafeEqual } = require('node:crypto');
const mongoose = require('mongoose');
const { ApiError, aiEnabled } = require('../ai/provider.ts');

const PASS_DAYS = 30;
const DAY_MS = 86400000;
const CURRENCY = 'INR';
const LINK_ID = /^plink_[a-zA-Z0-9]+$/;
const Pass = mongoose.model('BillingPass', new mongoose.Schema({
  _id: String,
  mode: String,
  linkId: { type: String, index: true },
  checkoutUrl: String,
  amount: Number,
  activeUntil: Date,
}));

const billingMode = () => process.env.BILLING_MODE || 'off';
const billingUnavailable = () => new ApiError(503, 'billing_unavailable', 'Checkout is temporarily unavailable. Try again shortly.');
const passId = (sub, mode) => mode + ':' + createHash('sha256').update(sub).digest('hex');

function configuration(mode) {
  const { RAZORPAY_KEY_ID: key, RAZORPAY_KEY_SECRET: secret, RAZORPAY_WEBHOOK_SECRET: webhookSecret } = process.env;
  const amount = Number(process.env.BILLING_PRICE_PAISE?.trim() || 29900);
  if (!['test', 'live'].includes(mode) || !key?.startsWith('rzp_' + mode + '_') || !secret || !webhookSecret ||
      !Number.isSafeInteger(amount) || amount < 100) {
    throw billingUnavailable();
  }
  return { key, secret, webhookSecret, amount };
}

function plan(mode) {
  if (mode === 'off') return { enabled: false };
  return { enabled: true, testMode: mode === 'test', amount: configuration(mode).amount, currency: CURRENCY, days: PASS_DAYS };
}

async function assertPaidAccess(sub) {
  const mode = billingMode();
  if (mode === 'off') return;
  const access = await Pass.exists({ _id: passId(sub, mode), activeUntil: { $gt: new Date() } });
  if (!access) throw new ApiError(402, 'pass_required', 'Get a Course Generator Pass from Pricing to use live AI.');
}

async function razorpay(config, path, body) {
  try {
    const response = await fetch('https://api.razorpay.com/v1/payment_links' + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: 'Basic ' + Buffer.from(config.key + ':' + config.secret).toString('base64'),
        'Content-Type': 'application/json',
      },
      body: body && JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw billingUnavailable();
    return await response.json();
  } catch {
    throw billingUnavailable();
  }
}

function checkoutUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && ['rzp.io', 'rzp.page', 'razorpay.com'].includes(url.host) && !url.username && !url.password) {
      return url.href;
    }
  } catch {
    // A malformed provider response is handled as a checkout error.
  }
  throw billingUnavailable();
}

const isActive = (pass) => Boolean(pass?.activeUntil > new Date());
const findPass = (sub, mode) => Pass.findById(passId(sub, mode)).lean();
const status = (pass) => ({
  active: isActive(pass),
  activeUntil: pass?.activeUntil ?? null,
  pending: Boolean(pass && !pass.activeUntil && pass.checkoutUrl),
  pendingAmount: pass && !pass.activeUntil && pass.checkoutUrl ? pass.amount : null,
});

async function activate(mode, link) {
  if (!LINK_ID.test(link?.id || '') || link.currency !== CURRENCY || link.status !== 'paid' ||
      !Number.isSafeInteger(link.amount) || link.amount_paid !== link.amount) return;
  // Both the webhook and checkout return can arrive repeatedly or concurrently.
  await Pass.updateOne({ mode, linkId: link.id, amount: link.amount, activeUntil: null }, {
    $set: { activeUntil: new Date(Date.now() + PASS_DAYS * DAY_MS) },
  });
}

async function reconcile(pass, mode, config) {
  if (!pass || pass.activeUntil || !pass.checkoutUrl) return pass;
  const link = await razorpay(config, '/' + pass.linkId);
  if (link?.id !== pass.linkId || link?.currency !== CURRENCY || link?.amount !== pass.amount) throw billingUnavailable();
  if (link.status === 'paid') {
    await activate(mode, link);
  } else if (['expired', 'cancelled'].includes(link.status)) {
    await Pass.updateOne({ _id: pass._id, linkId: pass.linkId, activeUntil: null }, { $unset: { checkoutUrl: 1 } });
  }
  return Pass.findById(pass._id).lean();
}

async function accountStatus(sub, mode, refresh = false) {
  if (mode === 'off') return status(null);
  if (mongoose.connection.readyState !== 1) throw billingUnavailable();
  const pass = await findPass(sub, mode);
  return status(refresh ? await reconcile(pass, mode, configuration(mode)) : pass);
}

async function startCheckout(sub, mode) {
  if (mode === 'off' || !aiEnabled() || mongoose.connection.readyState !== 1) throw billingUnavailable();
  const config = configuration(mode);
  const pass = await reconcile(await findPass(sub, mode), mode, config);
  if (isActive(pass)) return status(pass);
  if (pass?.checkoutUrl && !pass.activeUntil) return { url: pass.checkoutUrl };

  const client = (process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim();
  const callback = new URL('/pricing/return', client);
  const reference = randomUUID();
  const link = await razorpay(config, '', {
    amount: config.amount,
    currency: CURRENCY,
    accept_partial: false,
    description: 'Text-to-Learn Course Generator Pass (' + PASS_DAYS + ' days)',
    expire_by: Math.floor(Date.now() / 1000) + 3600,
    reference_id: reference,
    ...(callback.protocol === 'https:' && { callback_url: callback.href, callback_method: 'get' }),
  });
  if (!LINK_ID.test(link?.id || '') || link.status !== 'created' || link.amount !== config.amount ||
      link.currency !== CURRENCY || link.reference_id !== reference) throw billingUnavailable();
  const next = { mode, linkId: link.id, checkoutUrl: checkoutUrl(link.short_url), amount: config.amount, activeUntil: null };
  const _id = passId(sub, mode);
  if (pass) {
    await Pass.updateOne(
      { _id, linkId: pass.linkId, activeUntil: pass.activeUntil ?? null },
      { $set: next },
    );
  } else {
    await Pass.updateOne({ _id }, { $setOnInsert: next }, { upsert: true }).catch((error) => {
      if (error.code !== 11000) throw error;
    });
  }
  // Only return the checkout recorded for this account, even when two requests create links.
  const current = await findPass(sub, mode);
  if (isActive(current)) return status(current);
  if (current?.checkoutUrl && !current.activeUntil) return { url: current.checkoutUrl };
  throw billingUnavailable();
}

async function handleWebhook(mode, body, signature) {
  if (mode === 'off') throw new ApiError(404, 'billing_disabled', 'Billing is disabled.');
  const { webhookSecret } = configuration(mode);
  const invalid = new ApiError(400, 'invalid_signature', 'Invalid webhook signature.');
  if (!Buffer.isBuffer(body) || !/^[a-f0-9]{64}$/i.test(signature || '')) throw invalid;
  const expected = createHmac('sha256', webhookSecret).update(body).digest();
  if (!timingSafeEqual(expected, Buffer.from(signature, 'hex'))) throw invalid;
  const event = JSON.parse(body.toString('utf8'));
  if (event.event === 'payment_link.paid') {
    if (mongoose.connection.readyState !== 1) throw billingUnavailable();
    await activate(mode, event.payload?.payment_link?.entity);
  }
}

module.exports = { billingMode, plan, assertPaidAccess, accountStatus, startCheckout, handleWebhook };
