import { Link, useParams } from 'react-router-dom';
import { usePageTitle } from '../components/ui.jsx';
import { DeliveryLog, DeliveryTracker, LedgerPanel, ProofGallery } from '../components/domain.jsx';
import NotFound from './NotFound.jsx';
import { useAuth, useNow } from '../store/hooks.js';
import { deliveryStatusLabel, getTarget, targetName } from '../store/selectors.js';
import { fmtDate, fmtDateTime, firstName, relDay } from '../lib/format.js';

export default function Track() {
  const { code } = useParams();
  const { state: s } = useAuth();
  const now = useNow(15000);
  const d = s.deliveries.find((x) => x.code.toLowerCase() === code.toLowerCase() || x.id === code);
  usePageTitle(d ? `Delivery ${d.code}` : 'Delivery');
  if (!d) return <NotFound what="delivery" />;

  const b = s.beneficiaries.find((x) => x.id === d.beneficiaryId);
  const m = d.milestoneId ? s.milestones.find((x) => x.id === d.milestoneId) : null;
  const fund = d.fundSource ? getTarget(s, d.fundSource.targetType, d.fundSource.targetId) : null;
  const delivered = d.status === 'delivered';
  const last = d.events[d.events.length - 1];

  return (
    <div className="wrap">
      <header className="page-head">
        <div className="row-wrap gap-xs animate-fade-rise"><span className="tag">{d.code}</span><span className="tag">By {d.partner}</span></div>
        <h1 className="title mt-m animate-fade-rise">{delivered ? <>Delivered to <em>{firstName(b?.name)}.</em></> : <>On its way to <em>{firstName(b?.name)}.</em></>}</h1>
        <p className="lead animate-fade-rise-delay">
          {delivered
            ? `Handed over on ${fmtDateTime(last.at)}.`
            : `${deliveryStatusLabel(d.status)}. Expected ${fmtDate(d.eta)}, ${relDay(d.eta, now)}.`}
        </p>
        {!delivered && <div className="row gap-s mt-s animate-fade-rise-delay-2 small muted"><span className="dot live" />Live: this page updates as the team records each step.</div>}
      </header>

      <div className="panel">
        <DeliveryTracker delivery={d} />
      </div>

      <div className="split mt-l">
        <section>
          <h2 className="h3">Progress</h2>
          <div className="mt-s"><DeliveryLog delivery={d} now={now} /></div>
        </section>
        <aside className="col gap-m">
          <div className="panel">
            <h3 className="h4">In this delivery</h3>
            <ul className="col gap-xs mt-s small">{d.items.map((i) => <li key={i}>{i}</li>)}</ul>
            <div className="divider" />
            <dl className="kv">
              <dt>For</dt><dd>{b ? <Link className="link" to={`/beneficiaries/${b.id}`}>{b.name}</Link> : 'Removed'}</dd>
              {m && <><dt>Milestone</dt><dd>{m.title}, {fmtDate(m.date)}</dd></>}
              {fund && <><dt>Funded from</dt><dd>{targetName(d.fundSource.targetType, fund)}</dd></>}
              <dt>Delivered by</dt><dd>{d.partner}</dd>
            </dl>
            <p className="tiny muted mt-m">For the child’s privacy, home addresses are never shown on tracking pages.</p>
          </div>
          {delivered && d.proof && (
            <div className="panel">
              <h3 className="h4">Proof of delivery</h3>
              {d.proof.receivedBy && <p className="small muted mt-xs">Received by {d.proof.receivedBy}.</p>}
              <div className="mt-m"><ProofGallery proofs={[{ id: 'pod', type: 'photo', ...d.proof }]} /></div>
            </div>
          )}
          {delivered && <LedgerPanel type="delivery" record={d} title="Delivery on the ledger" />}
        </aside>
      </div>
    </div>
  );
}
