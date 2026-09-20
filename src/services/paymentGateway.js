/**
 * Payment gateway adapter — Zoho Payments.
 *
 * This replaces the Azure fiat gateway at the payment layer only; the rest of the
 * donation flow is unchanged (payment captured -> donation recorded -> ledger).
 *
 * DEMO_MODE (default): the checkout is simulated so the full flow can be exercised
 * without credentials. No card data is ever collected by this app — in production
 * card entry happens inside Zoho's hosted widget.
 *
 * Going live:
 *   1. Server: create a payment session with the Zoho Payments API using your
 *      OAuth credentials (never in the browser) and return its id from
 *      POST /api/payments/session.
 *   2. Browser: open Zoho's hosted checkout with that session id (replace the body
 *      of collectPayment below).
 *   3. Server: verify the payment via Zoho's webhook / status API, then create the
 *      donation record. Never trust the browser's success callback alone.
 */
import { DEMO_MODE } from '../config/app.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = (n) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join('');

export const PAYMENT_METHODS = [
  { key: 'upi', label: 'UPI', note: 'Pay from any UPI app' },
  { key: 'card', label: 'Card', note: 'Credit or debit card' },
  { key: 'netbanking', label: 'Net banking', note: 'Choose your bank' },
  { key: 'wallet', label: 'Wallet', note: 'Pay from a wallet balance' },
];

export const BANKS = ['State Bank of India', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Kotak Mahindra Bank', 'Indian Bank'];
export const WALLETS = ['Paytm', 'PhonePe', 'Amazon Pay', 'MobiKwik'];

export async function createPaymentSession({ amount, currency = 'INR' }) {
  if (!DEMO_MODE) throw new Error('Connect POST /api/payments/session to Zoho Payments (see README).');
  await wait(350);
  return { sessionId: 'zps_' + rand(12), amount, currency };
}

/**
 * @returns {Promise<{ok:boolean, paymentId?:string, method:string, error?:string}>}
 */
export async function collectPayment({ session, method, instrument }, onStage = () => {}) {
  if (!DEMO_MODE) throw new Error('Open the Zoho Payments hosted checkout here (see README).');
  onStage('Contacting Zoho Payments');
  await wait(800);
  onStage('Authorising your payment');
  await wait(900);
  // Demo affordance: a UPI ID containing "fail" simulates a declined payment.
  if (method === 'upi' && /fail/i.test(instrument || '')) {
    return { ok: false, method, error: 'The bank declined this payment. Nothing was charged, so you can try another method.' };
  }
  return { ok: true, method, paymentId: 'pay_' + rand(14), sessionId: session.sessionId };
}
