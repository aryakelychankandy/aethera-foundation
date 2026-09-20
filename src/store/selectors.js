/**
 * Pure functions over the app state. No side effects.
 *
 * Accounting model
 *  - collected  = captured donations for a person or cause
 *  - utilized   = approved utilization entries (maker-checker approved)
 *  - reserved   = pending utilization entries (awaiting a checker)
 *  - available  = collected - utilized - reserved
 *  - "where did my money go" matches each donation to approved utilization
 *    first-in, first-out, so a donor sees exactly which spend their rupees funded.
 */
import { DELIVERY_STATUSES } from '../config/app.js';

const sum = (arr, f) => arr.reduce((t, x) => t + f(x), 0);
export const isAdmin = (u) => Boolean(u && (u.role === 'maker' || u.role === 'checker'));

export function getTarget(s, type, id) {
  return type === 'person' ? s.beneficiaries.find((b) => b.id === id) : s.causes.find((c) => c.id === id);
}
export const targetName = (type, t) => (t ? (type === 'person' ? t.name : t.title) : 'Removed');
export const targetPath = (type, id) => (type === 'person' ? `/beneficiaries/${id}` : `/causes/${id}`);

export const donationsFor = (s, type, id) => s.donations.filter((d) => d.targetType === type && d.targetId === id && d.status === 'captured');
export const utilsFor = (s, type, id, status) => s.utilizations.filter((u) => u.targetType === type && u.targetId === id && (!status || u.status === status));

export function totalsFor(s, type, id) {
  const t = getTarget(s, type, id);
  const dons = donationsFor(s, type, id);
  const collected = sum(dons, (d) => d.amount);
  const utilized = sum(utilsFor(s, type, id, 'approved'), (u) => u.amount);
  const reserved = sum(utilsFor(s, type, id, 'pending'), (u) => u.amount);
  const target = t?.targetAmount || 0;
  return {
    collected, utilized, reserved, available: collected - utilized - reserved, target,
    pct: target ? Math.min(100, (collected / target) * 100) : 0,
    utilizedPct: collected ? (utilized / collected) * 100 : 0,
    reservedPct: collected ? (reserved / collected) * 100 : 0,
    donations: dons.length,
    donors: new Set(dons.map((d) => d.donorId || d.donor.email)).size,
  };
}

/** Approved spend that benefited a beneficiary, whether paid from their own funds or from a cause fund. */
export function utilsForBeneficiary(s, benId, status = 'approved') {
  return s.utilizations
    .filter((u) => u.status === status && (u.beneficiaryId === benId || (u.targetType === 'person' && u.targetId === benId)))
    .sort((a, b) => new Date(b.date) - new Date(a.date));
}

/** FIFO match of donations to approved utilization for one person/cause. */
export function allocate(s, type, id) {
  const dons = donationsFor(s, type, id).slice().sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const utils = utilsFor(s, type, id, 'approved').slice().sort((a, b) => new Date(a.date) - new Date(b.date));
  const out = {};
  dons.forEach((d) => { out[d.id] = { slices: [], used: 0, held: d.amount, amount: d.amount }; });
  let i = 0;
  let left = dons[0] ? dons[0].amount : 0;
  utils.forEach((u) => {
    let need = u.amount;
    while (need > 0 && i < dons.length) {
      const take = Math.min(need, left);
      if (take > 0) {
        const rec = out[dons[i].id];
        rec.slices.push({ utilizationId: u.id, amount: take });
        rec.used += take;
        rec.held -= take;
        need -= take;
        left -= take;
      }
      if (left <= 0) { i += 1; left = dons[i] ? dons[i].amount : 0; }
    }
  });
  return out;
}

export function allocationFor(s, donation) {
  const alloc = allocate(s, donation.targetType, donation.targetId)[donation.id] || { slices: [], used: 0, held: donation.amount, amount: donation.amount };
  return {
    ...alloc,
    slices: alloc.slices.map((sl) => ({ ...sl, utilization: s.utilizations.find((u) => u.id === sl.utilizationId) })).filter((x) => x.utilization),
  };
}

/* ---------- Donors and titles ---------- */
export const donorDonations = (s, userId) => s.donations.filter((d) => d.donorId === userId && d.status === 'captured');
export const donorTotal = (s, userId) => sum(donorDonations(s, userId), (d) => d.amount);

export function titleForAmount(s, amount) {
  const sorted = s.donorTitles.slice().sort((a, b) => a.min - b.min);
  let cur = null;
  sorted.forEach((t) => { if (amount >= t.min) cur = t; });
  const next = sorted.find((t) => t.min > amount) || null;
  return { current: cur, next, progress: cur && next ? ((amount - cur.min) / (next.min - cur.min)) * 100 : cur ? 100 : (next ? (amount / next.min) * 100 : 0) };
}
export const donorTitle = (s, userId) => titleForAmount(s, donorTotal(s, userId));

export function supportersFor(s, type, id) {
  const map = new Map();
  donationsFor(s, type, id).slice().sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)).forEach((d) => {
    const key = d.donorId || d.donor.email;
    const total = d.donorId ? donorTotal(s, d.donorId) : d.amount;
    map.set(key, { key, name: d.anonymous ? 'Anonymous' : d.displayName, anonymous: d.anonymous, title: titleForAmount(s, total).current, lastAt: d.createdAt });
  });
  return [...map.values()].sort((a, b) => new Date(b.lastAt) - new Date(a.lastAt));
}

/* ---------- Milestones and deliveries ---------- */
export const milestonesFor = (s, benId) => s.milestones.filter((m) => m.beneficiaryId === benId).sort((a, b) => new Date(a.date) - new Date(b.date));
export const deliveriesForBeneficiary = (s, benId) => s.deliveries.filter((d) => d.beneficiaryId === benId).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
export function nextMilestone(s, benId) {
  return milestonesFor(s, benId).find((m) => m.status !== 'completed') || null;
}
export function upcomingMilestones(s, days = 60) {
  const from = Date.now() - 2 * 86400000;
  const to = Date.now() + days * 86400000;
  return s.milestones
    .filter((m) => m.status !== 'completed' && new Date(m.date) >= from && new Date(m.date) <= to)
    .sort((a, b) => new Date(a.date) - new Date(b.date));
}
export const deliveryStatusLabel = (key) => DELIVERY_STATUSES.find((x) => x.key === key)?.label || key;
export const deliveryIndex = (key) => DELIVERY_STATUSES.findIndex((x) => x.key === key);
export const isDeliveryActive = (d) => d.status !== 'delivered';

export function donorDeliveries(s, userId) {
  const ids = new Set();
  donorDonations(s, userId).forEach((d) => {
    allocationFor(s, d).slices.forEach((sl) => { if (sl.utilization.deliveryId) ids.add(sl.utilization.deliveryId); });
    if (d.targetType === 'person') s.deliveries.filter((x) => x.beneficiaryId === d.targetId && x.fundSource?.targetId === d.targetId).forEach((x) => ids.add(x.id));
  });
  return s.deliveries.filter((d) => ids.has(d.id)).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

/** Recent things that happened because of this donor's gifts. */
export function donorFeed(s, userId, limit = 8) {
  const items = [];
  const dons = donorDonations(s, userId);
  dons.forEach((d) => {
    allocationFor(s, d).slices.forEach((sl) => {
      items.push({ at: sl.utilization.decidedAt || sl.utilization.date, kind: 'spend', text: `${'₹' + Math.round(sl.amount).toLocaleString('en-IN')} of your gift paid for “${sl.utilization.title}”`, to: `/dashboard/donations/${d.id}` });
    });
    if (d.targetType === 'person') {
      const b = s.beneficiaries.find((x) => x.id === d.targetId);
      milestonesFor(s, d.targetId).filter((m) => m.status === 'completed' && new Date(m.completedAt) > new Date(d.createdAt) && m.type !== 'intervention').forEach((m) => {
        items.push({ at: m.completedAt, kind: 'milestone', text: `${b?.name}: ${m.title}`, to: `/beneficiaries/${d.targetId}` });
      });
    }
  });
  donorDeliveries(s, userId).forEach((dl) => {
    const last = dl.events[dl.events.length - 1];
    items.push({ at: last.at, kind: 'delivery', text: `${deliveryStatusLabel(dl.status)}: ${dl.items.join(', ')}`, to: `/track/${dl.code}` });
  });
  const seen = new Set();
  return items.filter((i) => { const k = i.text; if (seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, limit);
}

/* ---------- Ledger ---------- */
export function ledgerRecords(s) {
  const rows = [];
  s.donations.forEach((r) => r.ledger && rows.push({ type: 'donation', id: r.id, label: `Donation ${r.id}`, at: r.createdAt, record: r }));
  s.utilizations.forEach((r) => r.ledger && rows.push({ type: 'utilization', id: r.id, label: r.title, at: r.decidedAt || r.date, record: r }));
  s.deliveries.forEach((r) => r.ledger && rows.push({ type: 'delivery', id: r.id, label: `Delivery ${r.code}`, at: r.events[r.events.length - 1].at, record: r }));
  s.milestones.forEach((r) => r.ledger && rows.push({ type: 'milestone', id: r.id, label: r.title, at: r.completedAt, record: r }));
  return rows.sort((a, b) => new Date(b.at) - new Date(a.at));
}

/* ---------- Overall metrics and charts ---------- */
export function overall(s) {
  const captured = s.donations.filter((d) => d.status === 'captured');
  const collected = sum(captured, (d) => d.amount);
  const utilized = sum(s.utilizations.filter((u) => u.status === 'approved'), (u) => u.amount);
  const reserved = sum(s.utilizations.filter((u) => u.status === 'pending'), (u) => u.amount);
  const personCollected = sum(captured.filter((d) => d.targetType === 'person'), (d) => d.amount);
  const records = ledgerRecords(s);
  return {
    collected, utilized, reserved, available: collected - utilized - reserved,
    personCollected, causeCollected: collected - personCollected,
    donors: new Set(captured.map((d) => d.donorId || d.donor.email)).size,
    donationCount: captured.length,
    beneficiaries: s.beneficiaries.filter((b) => b.status === 'published').length,
    causes: s.causes.filter((c) => c.status === 'published').length,
    delivered: s.deliveries.filter((d) => d.status === 'delivered').length,
    inFlight: s.deliveries.filter((d) => d.status !== 'delivered').length,
    milestonesDone: s.milestones.filter((m) => m.status === 'completed').length,
    pendingApprovals: s.utilizations.filter((u) => u.status === 'pending').length,
    ledgerTotal: records.length,
    ledgerAnchored: records.filter((r) => r.record.ledger.status === 'anchored').length,
  };
}

export function monthlySeries(s, months = 6) {
  const now = new Date();
  const buckets = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    buckets.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleDateString('en-IN', { month: 'short' }), collected: 0, utilized: 0 });
  }
  const find = (iso) => { const d = new Date(iso); return buckets.find((b) => b.key === `${d.getFullYear()}-${d.getMonth()}`); };
  s.donations.filter((d) => d.status === 'captured').forEach((d) => { const b = find(d.createdAt); if (b) b.collected += d.amount; });
  s.utilizations.filter((u) => u.status === 'approved').forEach((u) => { const b = find(u.date); if (b) b.utilized += u.amount; });
  return buckets;
}

export function utilByCategory(s) {
  const map = {};
  s.utilizations.filter((u) => u.status === 'approved').forEach((u) => { map[u.category] = (map[u.category] || 0) + u.amount; });
  return Object.entries(map).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}

export function targetRows(s) {
  const rows = [];
  s.beneficiaries.forEach((b) => rows.push({ type: 'person', id: b.id, name: b.name, ...totalsFor(s, 'person', b.id) }));
  s.causes.forEach((c) => rows.push({ type: 'cause', id: c.id, name: c.title, ...totalsFor(s, 'cause', c.id) }));
  return rows;
}

/** Donor-safe check that a donor may see a delivery/donation record. */
export const ownsDonation = (user, d) => Boolean(user && d && (d.donorId === user.id || isAdmin(user)));
