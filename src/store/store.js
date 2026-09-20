/**
 * App store.
 *
 * DEMO_MODE: state is persisted in localStorage and synced between browser tabs
 * through the `storage` event, so an admin updating a delivery in one tab is seen
 * live by a donor in another. A real deployment replaces this module's persistence
 * with API calls; every function below is a single, well-defined backend operation.
 */
import { seedState, STATE_VERSION, hashPassword } from './seed.js';
import { totalsFor, isAdmin } from './selectors.js';
import { birthdayDates, birthdayMilestone } from './programme.js';
import { recordOnLedger, anchorOnChain, donorRef } from '../services/ledger.js';
import { uid, pad } from '../lib/id.js';
import { sha256 } from '../lib/sha256.js';
import { DELIVERY_STATUSES } from '../config/app.js';
import { CAUSE_IMAGES } from '../config/causeImages.js';

const KEY = 'aethera.state';
const SESSION_KEY = 'aethera.session';
const listeners = new Set();
let state = null;
let session = null;

/* ---------- persistence ---------- */
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== STATE_VERSION) return null;
    // Browsers that already hold demo data get the cause images too, without resetting their data.
    parsed.causes.forEach((c) => { if (!c.image && CAUSE_IMAGES[c.id]) c.image = CAUSE_IMAGES[c.id]; });
    return parsed;
  } catch { return null; }
}

function emit() { listeners.forEach((l) => l()); }

function init() {
  state = load();
  if (!state) {
    state = seedState();
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage unavailable: keep in memory */ }
  }
  try { session = JSON.parse(sessionStorage.getItem(SESSION_KEY)); } catch { session = null; }
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (e) => {
      if (e.key === KEY) { const s = load(); if (s) { state = s; emit(); } }
    });
    setTimeout(resumeAnchors, 800);
  }
}

export const getState = () => state;
export const getSession = () => session;
export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export function mutate(fn) {
  const next = JSON.parse(JSON.stringify(state));
  const result = fn(next);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    throw new Error('Browser storage is full. Remove some uploaded images or reset the demo data.');
  }
  state = next;
  emit();
  return result;
}

function setSession(userId) {
  session = userId ? { userId } : null;
  try {
    if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session)); else sessionStorage.removeItem(SESSION_KEY);
  } catch { /* ignore */ }
  emit();
}

export function resetData() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  state = seedState();
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ }
  emit();
}

/* ---------- ledger anchoring (record now, anchor on Polygon a moment later) ---------- */
const COLLECTIONS = { donation: 'donations', utilization: 'utilizations', delivery: 'deliveries', milestone: 'milestones' };

function scheduleAnchor(type, id, delay = 3500) {
  setTimeout(() => {
    try {
      mutate((s) => {
        const r = s[COLLECTIONS[type]].find((x) => x.id === id);
        if (r?.ledger && r.ledger.status === 'recorded') anchorOnChain(r.ledger);
      });
    } catch { /* storage full: stays "recorded" and retries on next load */ }
  }, delay);
}

function resumeAnchors() {
  let n = 0;
  Object.entries(COLLECTIONS).forEach(([type, col]) => {
    state[col].forEach((r) => { if (r.ledger?.status === 'recorded') { n += 1; scheduleAnchor(type, r.id, 1500 + n * 400); } });
  });
}

/* ---------- auth ---------- */
export function signup({ name, email, password, phone }) {
  const e = String(email).trim().toLowerCase();
  const id = uid('u');
  mutate((s) => {
    if (s.users.some((u) => u.email.toLowerCase() === e)) throw new Error('An account with this email already exists. Sign in instead.');
    s.users.push({
      id, name: name.trim(), email: e, password: hashPassword(e, password), role: 'donor', phone: phone || '',
      city: '', state: '', country: 'India', address: '', pincode: '', pan: '', displayName: name.trim(), anonymousDefault: false, createdAt: new Date().toISOString(),
    });
  });
  setSession(id);
  return id;
}

export function login(email, password) {
  const e = String(email).trim().toLowerCase();
  const u = state.users.find((x) => x.email.toLowerCase() === e);
  if (!u || u.password !== hashPassword(e, password)) throw new Error('That email and password do not match. Check them and try again.');
  setSession(u.id);
  return u;
}

export const logout = () => setSession(null);

export function updateProfile(userId, patch) {
  mutate((s) => {
    const u = s.users.find((x) => x.id === userId);
    if (!u) throw new Error('Account not found.');
    Object.assign(u, patch);
  });
}

/* ---------- donations ---------- */
function nextCert(s, when) {
  const max = s.donations.reduce((m, d) => Math.max(m, parseInt(d.certificate?.id.split('-')[2] || '0', 10)), 0);
  return `CERT-${new Date(when).getFullYear()}-${pad(max + 1)}`;
}
function nextDonationId(s) {
  const max = s.donations.reduce((m, d) => Math.max(m, parseInt(d.id.replace('don_', ''), 10) || 0), 0);
  return `don_${pad(max + 1, 4)}`;
}

export function createDonation({ userId, targetType, targetId, amount, donor, anonymous, displayName, dedication, message, gateway }) {
  const when = new Date().toISOString();
  const id = mutate((s) => {
    const user = s.users.find((u) => u.id === userId);
    if (!user) throw new Error('Sign in to donate.');
    const target = targetType === 'person' ? s.beneficiaries.find((b) => b.id === targetId) : s.causes.find((c) => c.id === targetId);
    if (!target || target.status !== 'published') throw new Error('This cause is no longer accepting donations.');
    const d = {
      id: nextDonationId(s), donorId: userId, donorRef: donorRef(userId), targetType, targetId, amount: Math.round(amount), currency: 'INR',
      donor, anonymous: Boolean(anonymous), displayName: anonymous ? 'Anonymous' : (displayName || user.name), dedication: dedication || '', message: message || '',
      gateway: { provider: 'Zoho Payments', ...gateway, status: 'succeeded' },
      channel: 'online', status: 'captured', createdAt: when, certificate: { id: nextCert(s, when), issuedAt: when }, ledger: null,
    };
    d.ledger = recordOnLedger('donation', d, when);
    s.donations.push(d);
    // Remember the details so the next donation is one step shorter.
    Object.assign(user, { phone: donor.phone || user.phone, city: donor.city || user.city, state: donor.state || user.state, pincode: donor.pincode || user.pincode, address: donor.address || user.address, pan: donor.pan || user.pan, displayName: displayName || user.displayName, anonymousDefault: Boolean(anonymous) });
    return d.id;
  });
  scheduleAnchor('donation', id);
  return id;
}

export function recordOfflineDonation({ targetType, targetId, amount, method, reference, donor, notes, date, adminId }) {
  const when = date || new Date().toISOString();
  const id = mutate((s) => {
    const target = targetType === 'person' ? s.beneficiaries.find((b) => b.id === targetId) : s.causes.find((c) => c.id === targetId);
    if (!target) throw new Error('Choose who this donation is for.');
    if (!(amount > 0)) throw new Error('Enter an amount greater than zero.');
    const match = s.users.find((u) => u.email.toLowerCase() === String(donor.email || '').toLowerCase());
    const d = {
      id: nextDonationId(s), donorId: match ? match.id : null, donorRef: donorRef(match ? match.id : donor.email || donor.name), targetType, targetId,
      amount: Math.round(amount), currency: 'INR', donor: { name: donor.name, email: donor.email || '', phone: donor.phone || '', city: '', state: '', pincode: '', address: '', pan: '' },
      anonymous: false, displayName: donor.name, dedication: '', message: notes || '',
      gateway: { provider: 'Offline', paymentId: reference || 'offline', method, status: 'succeeded', recordedBy: adminId },
      channel: 'offline', status: 'captured', createdAt: when, certificate: { id: nextCert(s, when), issuedAt: when }, ledger: null,
    };
    d.ledger = recordOnLedger('donation', d, when);
    s.donations.push(d);
    return d.id;
  });
  scheduleAnchor('donation', id);
  return id;
}

/* ---------- beneficiaries and causes ---------- */
const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24);

export function saveBeneficiary(data) {
  return mutate((s) => {
    if (data.status === 'published' && !data.consent) throw new Error('Record guardian consent before publishing a child’s profile.');
    if (data.id) {
      const b = s.beneficiaries.find((x) => x.id === data.id);
      Object.assign(b, data);
      return b.id;
    }
    const b = {
      photo: null, status: 'draft', consent: false, programme: true, needs: [], ...data,
      id: `b_${slug(data.name)}_${Math.random().toString(36).slice(2, 5)}`, createdAt: new Date().toISOString(),
    };
    s.beneficiaries.push(b);
    if (b.programme && b.dob) {
      birthdayDates(b.dob, b.createdAt).forEach(({ age, date }) => s.milestones.push(birthdayMilestone(b.id, age, date)));
    }
    return b.id;
  });
}

export function saveCause(data) {
  return mutate((s) => {
    if (data.id) { Object.assign(s.causes.find((x) => x.id === data.id), data); return data.id; }
    const c = { image: null, status: 'draft', ...data, id: `c_${slug(data.title)}_${Math.random().toString(36).slice(2, 5)}`, createdAt: new Date().toISOString() };
    s.causes.push(c);
    return c.id;
  });
}

/* ---------- milestones ---------- */
export function generateBirthdays(benId) {
  return mutate((s) => {
    const b = s.beneficiaries.find((x) => x.id === benId);
    if (!b?.dob) throw new Error('Add a date of birth first.');
    const have = new Set(s.milestones.filter((m) => m.beneficiaryId === benId && m.type === 'birthday').map((m) => m.age));
    let n = 0;
    birthdayDates(b.dob, new Date().toISOString()).forEach(({ age, date }) => {
      if (!have.has(age)) { s.milestones.push(birthdayMilestone(benId, age, date)); n += 1; }
    });
    return n;
  });
}

export function saveMilestone(data) {
  return mutate((s) => {
    if (data.id) { Object.assign(s.milestones.find((x) => x.id === data.id), data); return data.id; }
    const m = {
      status: 'scheduled', completedAt: null, programme: false, media: [], notes: '', deliveryId: null, ledger: null,
      foundation: { kit: false, invited: false, honoured: false, attended: false }, ...data, id: uid('ms'),
    };
    s.milestones.push(m);
    return m.id;
  });
}

export function setFoundationFlags(id, flags) {
  mutate((s) => { const m = s.milestones.find((x) => x.id === id); m.foundation = { ...m.foundation, ...flags }; });
}

function completeMilestoneIn(s, id, { notes, media }) {
  const m = s.milestones.find((x) => x.id === id);
  if (!m || m.status === 'completed') return null;
  m.status = 'completed';
  m.completedAt = new Date().toISOString();
  if (notes) m.notes = notes;
  if (media?.length) m.media = [...(m.media || []), ...media];
  m.ledger = recordOnLedger('milestone', m, m.completedAt);
  return m.id;
}

export function completeMilestone(id, extra = {}) {
  const done = mutate((s) => completeMilestoneIn(s, id, extra));
  if (done) scheduleAnchor('milestone', id);
}

export function deleteMilestone(id) {
  mutate((s) => {
    const m = s.milestones.find((x) => x.id === id);
    if (m?.status === 'completed') throw new Error('Completed milestones are part of the ledger and cannot be deleted.');
    s.milestones = s.milestones.filter((x) => x.id !== id);
  });
}

/* ---------- fund utilization (maker-checker) ---------- */
function pushUtilization(s, u) {
  const totals = totalsFor(s, u.targetType, u.targetId);
  if (!(u.amount > 0)) throw new Error('Enter an amount greater than zero.');
  if (u.amount > totals.available) throw new Error(`Only ₹${Math.round(totals.available).toLocaleString('en-IN')} is available in this fund.`);
  const rec = {
    id: uid('ut'), beneficiaryId: u.targetType === 'person' ? u.targetId : (u.beneficiaryId || null), proofs: [], milestoneId: null, deliveryId: null, description: '',
    ...u, status: 'pending', checkerId: null, decidedAt: null, rejectReason: '', createdAt: new Date().toISOString(), ledger: null,
  };
  s.utilizations.push(rec);
  return rec;
}

export function createUtilization(data) { return mutate((s) => pushUtilization(s, data).id); }

export function approveUtilization(id, checkerId) {
  mutate((s) => {
    const checker = s.users.find((u) => u.id === checkerId);
    const u = s.utilizations.find((x) => x.id === id);
    if (checker?.role !== 'checker') throw new Error('Only a checker can approve fund utilization.');
    if (u.makerId === checkerId) throw new Error('A different person must approve this entry (maker-checker).');
    if (u.status !== 'pending') throw new Error('This entry has already been decided.');
    const t = totalsFor(s, u.targetType, u.targetId);
    if (t.collected - t.utilized < u.amount) throw new Error('This fund no longer has enough collected money for this entry.');
    u.status = 'approved'; u.checkerId = checkerId; u.decidedAt = new Date().toISOString();
    u.ledger = recordOnLedger('utilization', u, u.decidedAt);
  });
  scheduleAnchor('utilization', id);
}

export function rejectUtilization(id, checkerId, reason) {
  mutate((s) => {
    const checker = s.users.find((u) => u.id === checkerId);
    const u = s.utilizations.find((x) => x.id === id);
    if (checker?.role !== 'checker') throw new Error('Only a checker can reject fund utilization.');
    if (u.makerId === checkerId) throw new Error('A different person must decide on this entry.');
    if (!reason?.trim()) throw new Error('Give a short reason so the maker can fix it.');
    u.status = 'rejected'; u.checkerId = checkerId; u.decidedAt = new Date().toISOString(); u.rejectReason = reason.trim();
  });
}

/* ---------- deliveries ---------- */
export function createDelivery({ beneficiaryId, milestoneId, items, partner, eta, cost, fundSource, makerId, title }) {
  return mutate((s) => {
    const b = s.beneficiaries.find((x) => x.id === beneficiaryId);
    if (!b) throw new Error('Choose a beneficiary.');
    if (!items.length) throw new Error('List at least one item.');
    const seq = s.deliveries.length + 1;
    const now = new Date().toISOString();
    const dl = {
      id: uid('dl'), code: `DLV-${new Date().getFullYear()}-${pad(seq, 4)}`, beneficiaryId, milestoneId: milestoneId || null, utilizationId: null,
      fundSource: fundSource || null, items, partner, status: 'scheduled', eta, cost: cost || 0,
      events: [{ id: uid('ev'), status: 'scheduled', at: now, note: 'Kit planned and funds reserved.', location: 'Foundation office' }],
      proof: null, ledger: null, createdAt: now,
    };
    if (cost > 0) {
      if (!fundSource) throw new Error('Choose which fund pays for this delivery.');
      const u = pushUtilization(s, {
        targetType: fundSource.targetType, targetId: fundSource.targetId, beneficiaryId, amount: cost, category: 'Logistics',
        title: title || `Delivery for ${b.name}: ${items.join(', ')}`, description: 'Created from a delivery. Add invoices as proof before approval.',
        date: now, makerId, milestoneId: milestoneId || null, deliveryId: dl.id,
      });
      dl.utilizationId = u.id;
    }
    if (milestoneId) { const m = s.milestones.find((x) => x.id === milestoneId); if (m) m.deliveryId = dl.id; }
    s.deliveries.push(dl);
    return dl.id;
  });
}

export function addDeliveryEvent(id, { status, note, location, proof, receivedBy }) {
  const delivered = mutate((s) => {
    const d = s.deliveries.find((x) => x.id === id);
    const cur = DELIVERY_STATUSES.findIndex((x) => x.key === d.status);
    const nxt = DELIVERY_STATUSES.findIndex((x) => x.key === status);
    if (nxt < cur) throw new Error('A delivery cannot move backwards.');
    const at = new Date().toISOString();
    d.events.push({ id: uid('ev'), status, at, note: note || '', location: location || '' });
    d.status = status;
    if (status === 'delivered') {
      d.proof = proof || { name: 'Delivery confirmation', caption: '', url: null, digest: sha256(d.id + ':pod'), receivedBy: receivedBy || '' };
      d.proof.receivedBy = receivedBy || d.proof.receivedBy || '';
      d.ledger = recordOnLedger('delivery', d, at);
      if (d.milestoneId) {
        const m = s.milestones.find((x) => x.id === d.milestoneId);
        if (m && m.type === 'birthday') completeMilestoneIn(s, m.id, { notes: '', media: d.proof.url ? [{ ...d.proof, id: uid('pf') }] : [] });
      }
      return true;
    }
    return false;
  });
  if (delivered) {
    scheduleAnchor('delivery', id);
    const m = getState().deliveries.find((x) => x.id === id)?.milestoneId;
    if (m) scheduleAnchor('milestone', m);
  }
}

/* ---------- donor titles ---------- */
export function saveDonorTitles(list) {
  mutate((s) => {
    const clean = list.map((t) => ({ ...t, min: Math.max(0, Number(t.min) || 0) })).sort((a, b) => a.min - b.min);
    if (new Set(clean.map((t) => t.min)).size !== clean.length) throw new Error('Each title needs a different starting amount.');
    if (clean.some((t) => !t.name.trim())) throw new Error('Every title needs a name.');
    s.donorTitles = clean;
  });
}

export { isAdmin };

init();
