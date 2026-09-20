import { Link } from 'react-router-dom';
import { ProofGallery, TitleBadge, DeliveryMini } from './domain.jsx';
import { Bar, Empty } from './ui.jsx';
import { useStore } from '../store/hooks.js';
import { fmtDate, inr } from '../lib/format.js';

/** One approved spend, with its proofs. Public-safe: no names of donors, no personal data. */
export function UtilEntry({ u, showFund = false }) {
  const s = useStore();
  const dl = u.deliveryId ? s.deliveries.find((d) => d.id === u.deliveryId) : null;
  const fund = u.targetType === 'cause' ? s.causes.find((c) => c.id === u.targetId) : null;
  return (
    <div className="panel tight">
      <div className="row between start" style={{ gap: '1rem' }}>
        <div className="grow">
          <h4 className="h4">{u.title}</h4>
          <div className="row-wrap gap-xs mt-xs">
            <span className="tag">{u.category}</span>
            <span className="small muted">{fmtDate(u.date)}</span>
            {showFund && fund && <Link to={`/causes/${fund.id}`} className="tag">Paid from {fund.title}</Link>}
          </div>
        </div>
        <div className="serif" style={{ fontSize: '1.75rem', lineHeight: 1 }}>{inr(u.amount)}</div>
      </div>
      {u.description && <p className="muted small mt-s">{u.description}</p>}
      {u.proofs?.length > 0 && <div className="mt-m"><ProofGallery proofs={u.proofs} /></div>}
      {dl && <div className="mt-m"><DeliveryMini d={dl} /></div>}
      <p className="tiny muted mt-s">Approved by a second person before it counted{u.ledger ? `. Ledger fingerprint ${u.ledger.hash.slice(0, 12)}…` : '.'}</p>
    </div>
  );
}

export function UtilList({ utils, showFund, empty = 'Nothing has been spent from this fund yet. The first entry will appear here with its invoices.' }) {
  if (!utils.length) return <Empty title="No spend yet">{empty}</Empty>;
  return <div className="col gap-m">{utils.map((u) => <UtilEntry key={u.id} u={u} showFund={showFund} />)}</div>;
}

export function Supporters({ list, limit = 8 }) {
  if (!list.length) return <p className="muted small">Be the first to give.</p>;
  return (
    <ul className="col gap-s">
      {list.slice(0, limit).map((p) => (
        <li key={p.key} className="row between small">
          <span>{p.name}</span>
          <TitleBadge title={p.title} solid={false} />
        </li>
      ))}
      {list.length > limit && <li className="muted small">and {list.length - limit} more</li>}
    </ul>
  );
}

/** Collected / used / held, in the same three numbers everywhere. */
export function FundMeter({ totals }) {
  return (
    <div className="col gap-m">
      <div>
        <div className="row between small"><span className="muted">Given</span><span><b className="strong">{inr(totals.collected)}</b> of {inr(totals.target)}</span></div>
        <div className="mt-xs"><Bar thick parts={[{ pct: totals.pct }]} /></div>
      </div>
      <div className="grid g2" style={{ gap: '1rem' }}>
        <div><div className="serif" style={{ fontSize: '1.75rem', lineHeight: 1 }}>{inr(totals.utilized)}</div><div className="stat-label">already used</div></div>
        <div><div className="serif" style={{ fontSize: '1.75rem', lineHeight: 1 }}>{inr(Math.max(0, totals.available + totals.reserved))}</div><div className="stat-label">held for upcoming use</div></div>
      </div>
      <Bar parts={[{ pct: totals.utilizedPct }, { pct: totals.reservedPct, soft: true }]} />
      <p className="tiny muted">Dark: used. Light: reserved for an entry awaiting approval. The rest is held until it can be used and shown here.</p>
    </div>
  );
}
