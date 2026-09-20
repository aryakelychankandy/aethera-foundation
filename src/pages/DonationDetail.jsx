import { Link, useParams } from 'react-router-dom';
import { Bar, Empty, usePageTitle } from '../components/ui.jsx';
import { DeliveryMini, LedgerPanel, ProofGallery, TitleBadge } from '../components/domain.jsx';
import NotFound from './NotFound.jsx';
import { useAuth } from '../store/hooks.js';
import { allocationFor, donorTitle, getTarget, ownsDonation, targetName, targetPath } from '../store/selectors.js';
import { fmtDate, fmtDateTime, inr } from '../lib/format.js';

export default function DonationDetail() {
  const { id } = useParams();
  const { user, state: s } = useAuth();
  const d = s.donations.find((x) => x.id === id);
  usePageTitle('Your gift');
  if (!d || !ownsDonation(user, d)) return <NotFound what="donation" />;

  const t = getTarget(s, d.targetType, d.targetId);
  const a = allocationFor(s, d);
  const title = donorTitle(s, d.donorId).current;

  return (
    <div className="wrap">
      <header className="page-head">
        <div className="row-wrap gap-xs animate-fade-rise">
          <span className="tag">{fmtDate(d.createdAt)}</span>
          <span className="tag">{d.gateway.provider}, {d.gateway.method.replace('_', ' ')}</span>
          <TitleBadge title={title} />
        </div>
        <h1 className="title mt-m animate-fade-rise">{inr(d.amount)} <em>to {targetName(d.targetType, t)}.</em></h1>
        <p className="lead animate-fade-rise-delay">Here is exactly where your money has gone so far. Rupees are matched to spending in the order they arrived, first in, first out.</p>
        <div className="actions animate-fade-rise-delay-2">
          <Link to={`/certificate/${d.id}`} className="btn btn-md">View certificate</Link>
          <Link to={targetPath(d.targetType, d.targetId)} className="btn btn-outline btn-md">See {d.targetType === 'person' ? 'their journey' : 'the cause'}</Link>
        </div>
      </header>

      <div className="split">
        <section className="col gap-m">
          <div className="panel">
            <div className="row between small"><span><b className="strong">{inr(a.used)}</b> used</span><span className="muted">{inr(a.held)} held for upcoming use</span></div>
            <div className="mt-s"><Bar thick parts={[{ pct: (a.used / d.amount) * 100 }]} /></div>
            {a.held > 0 && <p className="tiny muted mt-s">The rest is held in the {d.targetType === 'person' ? 'child’s' : 'cause'} fund. As soon as it is spent, the entry appears below with its proof.</p>}
          </div>

          <h2 className="h3 mt-s">What your rupees paid for</h2>
          {a.slices.length === 0 ? (
            <Empty title="Not spent yet">The foundation has not yet used this gift. When it does, the entry, its invoices and photos will appear here.</Empty>
          ) : a.slices.map((sl) => {
            const u = sl.utilization;
            const dl = u.deliveryId ? s.deliveries.find((x) => x.id === u.deliveryId) : null;
            return (
              <div key={u.id} className="panel tight">
                <div className="row between start" style={{ gap: '1rem' }}>
                  <div className="grow">
                    <h4 className="h4">{u.title}</h4>
                    <div className="row-wrap gap-xs mt-xs"><span className="tag">{u.category}</span><span className="small muted">{fmtDate(u.date)}</span></div>
                  </div>
                  <div className="right">
                    <div className="serif" style={{ fontSize: '1.75rem', lineHeight: 1 }}>{inr(sl.amount)}</div>
                    <div className="tiny muted">of {inr(u.amount)} spent</div>
                  </div>
                </div>
                {u.description && <p className="small muted mt-s">{u.description}</p>}
                {u.proofs?.length > 0 && <div className="mt-m"><ProofGallery proofs={u.proofs} /></div>}
                {dl && <div className="mt-m"><DeliveryMini d={dl} /></div>}
              </div>
            );
          })}
        </section>

        <aside className="col gap-m sticky">
          <div className="panel">
            <h3 className="h4">Payment</h3>
            <dl className="kv mt-s">
              <dt>Amount</dt><dd>{inr(d.amount)}</dd>
              <dt>Status</dt><dd>Received</dd>
              <dt>Reference</dt><dd className="hash">{d.gateway.paymentId}</dd>
              <dt>Received</dt><dd>{fmtDateTime(d.createdAt)}</dd>
              <dt>Certificate</dt><dd>{d.certificate.id}</dd>
            </dl>
            {d.dedication && <p className="small mt-m">In honour or memory of {d.dedication}</p>}
          </div>
          <LedgerPanel type="donation" record={d} title="Ledger record" />
        </aside>
      </div>
    </div>
  );
}
