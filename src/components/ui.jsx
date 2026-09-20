import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { initials, inrCompact, inr } from '../lib/format.js';
import { useToasts } from '../store/toast.js';
import { BRAND } from '../config/app.js';

/* ---------- Icons (stroke, 1.5) ---------- */
const Svg = ({ children, size = 16, ...p }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>{children}</svg>
);
export const IconCheck = (p) => <Svg {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></Svg>;
export const IconClose = (p) => <Svg {...p}><path d="M6 6l12 12M18 6L6 18" /></Svg>;
export const IconDoc = (p) => <Svg {...p}><path d="M7 3h7l4 4v14H7z" /><path d="M14 3v4h4M9.5 12h5M9.5 16h5" /></Svg>;
export const IconImage = (p) => <Svg {...p}><rect x="3.5" y="5" width="17" height="14" rx="2" /><circle cx="9" cy="10.5" r="1.5" /><path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5" /></Svg>;
export const IconShield = (p) => <Svg {...p}><path d="M12 3l7 3v5.5c0 4.4-2.9 8-7 9.5-4.1-1.5-7-5.1-7-9.5V6z" /><path d="M9 12l2.2 2.2L15.5 10" /></Svg>;
export const IconLink = (p) => <Svg {...p}><path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1" /></Svg>;
export const IconPlus = (p) => <Svg {...p}><path d="M12 5v14M5 12h14" /></Svg>;

/* ---------- Generative monochrome artwork (stands in until a real photo is uploaded) ---------- */
function prng(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function Art({ seed = 'aethera', label = '', src, alt = '', ratio = 'r-43', round = '', className = '' }) {
  const uid = useId().replace(/:/g, '');
  const cls = `art ${ratio} ${round} ${className}`.trim();
  if (src) return <div className={cls}><img src={src} alt={alt} loading="lazy" /></div>;
  const r = prng(String(seed));
  const angle = Math.round(r() * 360);
  const shapes = Array.from({ length: 4 }, (_, i) => ({ cx: 40 + r() * 320, cy: 40 + r() * 320, rad: 70 + r() * 130, op: 0.05 + r() * 0.11, i }));
  const rings = Array.from({ length: 2 }, () => ({ cx: 60 + r() * 280, cy: 60 + r() * 280, rad: 90 + r() * 140 }));
  return (
    <div className={cls} role={alt ? 'img' : undefined} aria-label={alt || undefined}>
      <svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id={`g${uid}`} gradientTransform={`rotate(${angle} .5 .5)`}>
            <stop offset="0" stopColor="#f6f6f6" />
            <stop offset="1" stopColor="#d8d8d8" />
          </linearGradient>
          {shapes.map((s) => (
            <radialGradient key={s.i} id={`r${uid}${s.i}`}>
              <stop offset="0" stopColor="#000" stopOpacity={s.op * 1.6} />
              <stop offset="1" stopColor="#000" stopOpacity="0" />
            </radialGradient>
          ))}
        </defs>
        <rect width="400" height="400" fill={`url(#g${uid})`} />
        {shapes.map((s) => <circle key={s.i} cx={s.cx} cy={s.cy} r={s.rad} fill={`url(#r${uid}${s.i})`} />)}
        {rings.map((s, i) => <circle key={i} cx={s.cx} cy={s.cy} r={s.rad} fill="none" stroke="#000" strokeOpacity="0.13" strokeWidth="1" />)}
        {label && (
          <text x="26" y="292" fontFamily="'Instrument Serif', serif" fontStyle="italic" fontSize="104" fill="#000" fillOpacity="0.82" letterSpacing="-3">{label}</text>
        )}
      </svg>
    </div>
  );
}

export function Portrait({ item, ratio = 'r-45', round, className }) {
  return <Art seed={item.id} label={initials(item.name || item.title)} src={item.photo || item.image} alt="" ratio={ratio} round={round} className={className} />;
}

export function Avatar({ name, seed, size = '' }) {
  return <Art seed={seed || name} label={initials(name)} ratio="r-1" round="round-full" className={`avatar ${size}`} />;
}

/* ---------- Modal ---------- */
export function Modal({ open, onClose, title, children, wide, footer }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined}>
        <div className="modal-head">
          <h2 className="h3">{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><IconClose /></button>
        </div>
        {children}
        {footer && <div className="row-wrap mt-l" style={{ justifyContent: 'flex-end' }}>{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Toaster() {
  const toasts = useToasts();
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => <div key={t.id} className={`toast ${t.kind === 'bad' ? 'bad' : ''}`}>{t.message}</div>)}
    </div>
  );
}

/* ---------- Form bits ---------- */
export function Field({ label, hint, error, children, className = '' }) {
  return (
    <label className={`field ${className}`}>
      {label && <span className="label">{label}</span>}
      {children}
      {hint && !error && <span className="hint">{hint}</span>}
      {error && <span className="error" role="alert">{error}</span>}
    </label>
  );
}

export function Seg({ options, value, onChange, label }) {
  return (
    <div className="seg" role="tablist" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={value === o.value} className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

/* ---------- Data display ---------- */
export function Bar({ parts, thick }) {
  return (
    <div className={`bar ${thick ? 'thick' : ''}`} role="img" aria-label={parts.map((p) => `${Math.round(p.pct)}%`).join(', ')}>
      {parts.map((p, i) => <i key={i} className={p.soft ? 'soft' : ''} style={{ width: `${Math.max(0, Math.min(100, p.pct))}%` }} />)}
    </div>
  );
}

export function Stat({ value, label, sub, small }) {
  return (
    <div>
      <div className={`stat-value ${small ? 'sm' : ''}`}>{value}</div>
      <div className="stat-label">{label}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}

const TONE = {
  captured: ['ok', 'Received'], approved: ['ok', 'Approved'], pending: ['warn', 'Awaiting checker'], rejected: ['bad', 'Rejected'],
  scheduled: ['', 'Scheduled'], packed: ['', 'Packed'], dispatched: ['ink', 'Dispatched'], out_for_delivery: ['live', 'Out for delivery'], delivered: ['ok', 'Delivered'],
  completed: ['ok', 'Completed'], published: ['ok', 'Published'], draft: ['warn', 'Draft'], archived: ['', 'Archived'],
  anchored: ['ok', 'Anchored on Polygon'], recorded: ['warn', 'Recorded on ledger'],
};
export function StatusTag({ status, label }) {
  const [tone, text] = TONE[status] || ['', status];
  return <span className="tag"><span className={`dot ${tone}`} />{label || text}</span>;
}

export function Empty({ title, children, action }) {
  return (
    <div className="empty">
      <h3 className="h4">{title}</h3>
      {children && <p className="muted small" style={{ maxWidth: '28rem', margin: '0 auto' }}>{children}</p>}
      {action && <div className="mt-m">{action}</div>}
    </div>
  );
}

/* ---------- Charts ---------- */
export function BarChart({ data, height = 220, aLabel = 'Collected', bLabel = 'Used' }) {
  const W = 640;
  const pad = { l: 46, r: 8, t: 12, b: 26 };
  const max = Math.max(1, ...data.map((d) => Math.max(d.a, d.b || 0)));
  const step = Math.pow(10, Math.floor(Math.log10(max)));
  const top = Math.ceil(max / step) * step;
  const iw = W - pad.l - pad.r;
  const ih = height - pad.t - pad.b;
  const gw = iw / data.length;
  const bw = Math.min(26, gw / 3);
  const y = (v) => pad.t + ih - (v / top) * ih;
  return (
    <div>
      <svg className="chart" viewBox={`0 0 ${W} ${height}`} width="100%" role="img" aria-label={`${aLabel} and ${bLabel} by month`}>
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={pad.l} x2={W - pad.r} y1={y(top * f)} y2={y(top * f)} stroke="#000" strokeOpacity="0.08" />
            <text x={pad.l - 8} y={y(top * f) + 4} textAnchor="end">{inrCompact(top * f).replace('₹', '')}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = pad.l + gw * i + gw / 2;
          return (
            <g key={d.label + i}>
              <rect x={cx - bw - 2} y={y(d.a)} width={bw} height={Math.max(0, pad.t + ih - y(d.a))} rx="4" fill="#000"><title>{`${aLabel}: ${inr(d.a)}`}</title></rect>
              <rect x={cx + 2} y={y(d.b || 0)} width={bw} height={Math.max(0, pad.t + ih - y(d.b || 0))} rx="4" fill="#000" fillOpacity="0.3"><title>{`${bLabel}: ${inr(d.b || 0)}`}</title></rect>
              <text x={cx} y={height - 6} textAnchor="middle">{d.label}</text>
            </g>
          );
        })}
      </svg>
      <div className="legend mt-xs"><span><i />{aLabel}</span><span><i className="soft" />{bLabel}</span></div>
    </div>
  );
}

export function HBars({ rows, format = inr }) {
  const total = rows.reduce((t, r) => t + r.value, 0) || 1;
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="col gap-m">
      {rows.map((r) => (
        <div key={r.label} className="hbar-row">
          <div className="row between small"><span>{r.label}</span><span className="muted">{format(r.value)}, {Math.round((r.value / total) * 100)}%</span></div>
          <Bar parts={[{ pct: (r.value / max) * 100 }]} />
        </div>
      ))}
    </div>
  );
}

/* ---------- Count-up, once, when scrolled into view ---------- */
export function CountUp({ value, format = (v) => String(Math.round(v)), duration = 1400 }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(0);
  const started = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let raf;
    const run = () => {
      if (started.current) return;
      started.current = true;
      const t0 = performance.now();
      const tick = (t) => {
        const p = Math.min(1, (t - t0) / duration);
        setShown(value * (1 - Math.pow(1 - p, 3)));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    if (typeof IntersectionObserver === 'undefined') { setShown(value); return undefined; }
    const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { run(); io.disconnect(); } }, { threshold: 0.4 });
    io.observe(el);
    return () => { io.disconnect(); if (raf) cancelAnimationFrame(raf); };
  }, [value, duration]);
  useEffect(() => { if (started.current) setShown(value); }, [value]);
  return <span ref={ref}>{format(shown)}</span>;
}

export function usePageTitle(title) {
  useEffect(() => {
    const prev = document.title;
    document.title = title ? `${title} | ${BRAND.name}${BRAND.mark}` : `${BRAND.name}${BRAND.mark}`;
    return () => { document.title = prev; };
  }, [title]);
}
