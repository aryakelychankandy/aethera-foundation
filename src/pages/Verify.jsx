import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { IconCheck, IconClose, StatusTag, usePageTitle } from '../components/ui.jsx';
import { useAuth } from '../store/hooks.js';
import { getTarget, ledgerRecords, ownsDonation, targetName } from '../store/selectors.js';
import { verifyRecord } from '../services/ledger.js';
import { fmtDate, fmtDateTime, inr } from '../lib/format.js';

const TYPE_LABEL = { donation: 'Donation', utilization: 'Fund utilization', delivery: 'Delivery', milestone: 'Milestone' };

export default function Verify() {
  usePageTitle('Verify');
  const { code } = useParams();
  const navigate = useNavigate();
  const { user, state: s } = useAuth();
  const [q, setQ] = useState(code || '');

  const term = (code || '').trim();
  let hit = null;
  if (term) {
    const lower = term.toLowerCase();
    const records = ledgerRecords(s);
    hit = records.find((r) => r.type === 'donation' && (r.record.certificate.id.toLowerCase() === lower || r.record.id.toLowerCase() === lower))
      || (lower.length >= 12 ? records.find((r) => r.record.ledger.hash.startsWith(lower)) : null)
      || records.find((r) => r.type === 'delivery' && r.record.code.toLowerCase() === lower)
      || null;
  }
  const result = hit ? verifyRecord(hit.type, hit.record) : null;
  const rec = hit?.record;
  const showPrivate = hit?.type === 'donation' && ownsDonation(user, rec);

  return (
    <div className="wrap">
      <header className="page-head">
        <h1 className="title animate-fade-rise">Check it <em>yourself.</em></h1>
        <p className="lead animate-fade-rise-delay">Enter a certificate number, a delivery code or a ledger fingerprint. We recompute the fingerprint from the stored record and compare it with the one written to the ledger.</p>
        <form className="actions animate-fade-rise-delay-2" style={{ maxWidth: '36rem' }} onSubmit={(e) => { e.preventDefault(); if (q.trim()) navigate(`/verify/${encodeURIComponent(q.trim())}`); }}>
          <input className="input grow" style={{ borderRadius: '9999px', minWidth: '14rem' }} placeholder="CERT-2026-000012 or a fingerprint" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Certificate number, delivery code or fingerprint" />
          <button type="submit" className="btn btn-md">Verify</button>
        </form>
      </header>

      {term && !hit && (
        <div className="panel narrow">
          <div className="row gap-s"><span className="tag bad"><IconClose size={12} />Not found</span></div>
          <p className="muted small mt-s">No record matches “{term}”. Check for typing errors. Certificate numbers look like CERT-2026-000012, delivery codes like DLV-2026-0003.</p>
        </div>
      )}

      {hit && (
        <div className="split even">
          <div className="panel">
            <div className="row-wrap gap-s">
              {result.ok
                ? <span className="tag solid"><IconCheck size={12} />Verified</span>
                : <span className="tag bad"><IconClose size={12} />Does not match</span>}
              <span className="tag">{TYPE_LABEL[hit.type]}</span>
              <StatusTag status={rec.ledger.status} />
            </div>
            <h2 className="h3 mt-m">{result.ok ? 'This record matches the ledger.' : 'This record differs from what was written to the ledger.'}</h2>
            <p className="muted small mt-xs">{result.ok ? 'The fingerprint recomputed from the record today is identical to the one recorded at the time. Nothing has been altered since.' : 'The stored record no longer produces the recorded fingerprint. It may have been altered.'}</p>
            <dl className="kv mt-m">
              <dt>Type</dt><dd>{TYPE_LABEL[hit.type]}</dd>
              {hit.type === 'donation' && <><dt>Certificate</dt><dd>{rec.certificate.id}</dd><dt>Date</dt><dd>{fmtDate(rec.createdAt)}</dd><dt>For</dt><dd>{targetName(rec.targetType, getTarget(s, rec.targetType, rec.targetId))}</dd></>}
              {hit.type === 'utilization' && <><dt>Entry</dt><dd>{rec.title}</dd><dt>Amount</dt><dd>{inr(rec.amount)}</dd><dt>Date</dt><dd>{fmtDate(rec.date)}</dd></>}
              {hit.type === 'delivery' && <><dt>Code</dt><dd>{rec.code}</dd><dt>Items</dt><dd>{rec.items.join(', ')}</dd></>}
              {hit.type === 'milestone' && <><dt>Milestone</dt><dd>{rec.title}</dd><dt>Date</dt><dd>{fmtDate(rec.completedAt)}</dd></>}
              {showPrivate && <><dt>Donor</dt><dd>{rec.donor.name}</dd><dt>Amount</dt><dd>{inr(rec.amount)}</dd></>}
            </dl>
            {hit.type === 'donation' && !showPrivate && <p className="tiny muted mt-m">The donor’s name and the amount are shown only to the donor and the foundation.</p>}
          </div>
          <div className="panel">
            <h3 className="h4">Ledger details</h3>
            <dl className="kv mt-s">
              <dt>Fingerprint</dt><dd className="hash">{rec.ledger.hash}</dd>
              <dt>Algorithm</dt><dd>{rec.ledger.algorithm}</dd>
              <dt>Ledger</dt><dd>{rec.ledger.ledger.provider}, receipt {rec.ledger.ledger.receipt}</dd>
              <dt>Recorded</dt><dd>{fmtDateTime(rec.ledger.ledger.recordedAt)}</dd>
              <dt>Public anchor</dt><dd>{rec.ledger.chain.txHash ? <span>{rec.ledger.chain.network}, block {rec.ledger.chain.block.toLocaleString('en-IN')}<br /><span className="hash tiny muted">{rec.ledger.chain.txHash}</span></span> : 'Waiting for anchor'}</dd>
            </dl>
            <p className="tiny muted mt-m">Only the fingerprint is public. Personal details and documents stay in private storage. <Link to="/transparency" className="link">How this works</Link></p>
          </div>
        </div>
      )}
    </div>
  );
}
