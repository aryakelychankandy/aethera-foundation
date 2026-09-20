const inrFmt = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

export function inr(n) {
  return '₹' + inrFmt.format(Math.round(Number(n) || 0));
}

/** ₹1.2 L, ₹3.4 Cr — Indian compact units for headline figures. */
export function inrCompact(n) {
  n = Number(n) || 0;
  if (n >= 1e7) return '₹' + (n / 1e7).toFixed(2).replace(/\.?0+$/, '') + ' Cr';
  if (n >= 1e5) return '₹' + (n / 1e5).toFixed(2).replace(/\.?0+$/, '') + ' L';
  return inr(n);
}

export function fmtDate(iso, opts) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-IN', opts || { day: 'numeric', month: 'short', year: 'numeric' });
}

export function fmtDateTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function daysBetween(iso, now = Date.now()) {
  const a = new Date(iso); a.setHours(0, 0, 0, 0);
  const b = new Date(now); b.setHours(0, 0, 0, 0);
  return Math.round((a - b) / 86400000);
}

/** "in 6 days", "today", "3 days ago" */
export function relDay(iso, now = Date.now()) {
  const d = daysBetween(iso, now);
  if (d === 0) return 'today';
  if (d === 1) return 'tomorrow';
  if (d === -1) return 'yesterday';
  if (d > 0) return d < 60 ? `in ${d} days` : `in ${Math.round(d / 30)} months`;
  return -d < 60 ? `${-d} days ago` : `${Math.round(-d / 30)} months ago`;
}

/** "just now", "12 min ago", "3 h ago", else a date */
export function relTime(iso, now = Date.now()) {
  const s = Math.round((now - new Date(iso).getTime()) / 1000);
  if (s < 45) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  if (s < 86400 * 7) return `${Math.round(s / 86400)} days ago`;
  return fmtDate(iso);
}

export function ageFrom(dobIso, now = new Date()) {
  const dob = new Date(dobIso);
  let a = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) a--;
  return a;
}

export function initials(name = '') {
  return name.replace(/[^\p{L}\s]/gu, '').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');
}

export function firstName(name = '') {
  return name.split(/\s+/)[0] || '';
}

export function plural(n, word, pl) {
  return `${n} ${n === 1 ? word : pl || word + 's'}`;
}

export function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function toInputDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function fromInputDate(v) {
  // Noon local time so timezone shifts never move the calendar day.
  return v ? new Date(v + 'T12:00:00').toISOString() : null;
}
