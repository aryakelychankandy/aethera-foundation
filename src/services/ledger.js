/**
 * Ledger service — tamper-evident proof for donations, fund utilization,
 * deliveries and milestones.
 *
 * Privacy invariant (from the architecture): only hashes and pointers ever leave
 * Azure. Payloads below therefore contain IDs, amounts and a pseudonymous donor
 * reference — never names, contact details or documents. Documents contribute
 * only their SHA-256 digest.
 *
 * DEMO_MODE: hashes are real (SHA-256 of a canonical payload) so integrity checks
 * genuinely work. The Azure Confidential Ledger receipt and the Polygon PoS
 * transaction are simulated identifiers. To go live, replace recordOnLedger and
 * anchorOnChain with calls to your backend (see README).
 */
import { sha256, stableStringify } from '../lib/sha256.js';

export function donorRef(userId) {
  return sha256('donor:' + (userId || 'walk-in')).slice(0, 16);
}

/** The exact, minimal payload that gets hashed for each record type. */
export function payloadFor(type, r) {
  switch (type) {
    case 'donation':
      return {
        t: 'donation', id: r.id, donorRef: r.donorRef, targetType: r.targetType, targetId: r.targetId,
        amount: r.amount, currency: r.currency, paymentRef: r.gateway?.paymentId || null, at: r.createdAt,
      };
    case 'utilization':
      return {
        t: 'utilization', id: r.id, sourceType: r.targetType, sourceId: r.targetId,
        beneficiaryId: r.beneficiaryId || null, amount: r.amount, category: r.category, on: r.date,
        proofs: (r.proofs || []).map((p) => p.digest || sha256(p.name)),
      };
    case 'delivery':
      return {
        t: 'delivery', id: r.id, beneficiaryId: r.beneficiaryId, items: r.items,
        deliveredAt: r.events?.find((e) => e.status === 'delivered')?.at || null,
        proof: r.proof?.digest || null,
      };
    case 'milestone':
      return { t: 'milestone', id: r.id, beneficiaryId: r.beneficiaryId, kind: r.type, title: r.title, completedAt: r.completedAt || null };
    default:
      throw new Error('Unknown ledger record type: ' + type);
  }
}

export function hashRecord(type, record) {
  return sha256(stableStringify(payloadFor(type, record)));
}

/** Step 1: write to the confidential ledger. Returns the ledger block for the record. */
export function recordOnLedger(type, record, at = new Date().toISOString()) {
  const hash = hashRecord(type, record);
  return {
    hash,
    algorithm: 'SHA-256',
    status: 'recorded',
    ledger: { provider: 'Azure Confidential Ledger', receipt: 'acl-' + hash.slice(0, 12), recordedAt: at },
    chain: { network: 'Polygon PoS', txHash: null, block: null, anchoredAt: null },
  };
}

/** Step 2: anchor the digest on Polygon. Mutates and returns the ledger block. */
export function anchorOnChain(ledger, at = new Date().toISOString()) {
  ledger.status = 'anchored';
  ledger.chain = {
    network: 'Polygon PoS',
    txHash: '0x' + sha256(ledger.hash + ':polygon'),
    block: 60000000 + parseInt(ledger.hash.slice(0, 6), 16) % 900000,
    anchoredAt: at,
  };
  return ledger;
}

/** Recompute the hash from the record as stored now and compare with the ledger. */
export function verifyRecord(type, record) {
  if (!record?.ledger) return { ok: false, reason: 'not_recorded' };
  const fresh = hashRecord(type, record);
  return { ok: fresh === record.ledger.hash, expected: record.ledger.hash, actual: fresh };
}

export const LEDGER_STATUS_LABEL = {
  recorded: 'Recorded on ledger',
  anchored: 'Anchored on Polygon',
};
