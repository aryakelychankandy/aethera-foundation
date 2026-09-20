import { Link } from 'react-router-dom';
import AdminHead from '../../components/AdminHead.jsx';
import { BarChart, Bar, HBars, Stat, usePageTitle } from '../../components/ui.jsx';
import { useAuth } from '../../store/hooks.js';
import { monthlySeries, overall, targetRows, targetPath, upcomingMilestones } from '../../store/selectors.js';
import { resetData } from '../../store/store.js';
import { toast } from '../../store/toast.js';
import { DEMO_MODE } from '../../config/app.js';
import { fmtDate, inr, inrCompact, relDay, firstName } from '../../lib/format.js';

export default function AdminOverview() {
  usePageTitle('Console');
  const { user, state: s } = useAuth();
  const o = overall(s);
  const series = monthlySeries(s).map((m) => ({ label: m.label, a: m.collected, b: m.utilized }));
  const rows = targetRows(s).sort((a, b) => b.collected - a.collected);
  const soon = upcomingMilestones(s, 30);
  const needsKit = soon.filter((m) => m.type === 'birthday' && !m.deliveryId);
  const notInvited = s.milestones.filter((m) => m.status !== 'completed' && (m.type === 'graduation' || m.type === 'occasion') && !m.foundation?.invited);
  const inFlight = s.deliveries.filter((d) => d.status !== 'delivered');
  const pending = s.utilizations.filter((u) => u.status === 'pending');

  return (
    <div className="wrap">
      <AdminHead
        title={<>Foundation <em>console.</em></>}
        lead={`Signed in as ${firstName(user.name)}, ${user.role === 'checker' ? 'a checker: you approve fund use logged by makers' : 'a maker: you log fund use, milestones and deliveries; a checker approves money movements'}.`}
      />

      <div className="grid g4" style={{ gap: '2rem' }}>
        <Stat value={inrCompact(o.collected)} label="received" sub={`${o.donationCount} gifts, ${o.donors} donors`} />
        <Stat value={inrCompact(o.utilized)} label="used, approved" sub={`${Math.round(o.collected ? (o.utilized / o.collected) * 100 : 0)}% of received`} />
        <Stat value={inrCompact(o.available + o.reserved)} label="held" sub={`${inrCompact(o.reserved)} reserved, awaiting approval`} />
        <Stat value={o.pendingApprovals} label="awaiting approval" sub={<Link className="link" to="/admin/approvals">Open the queue</Link>} />
      </div>

      <div className="split mt-xl">
        <section className="panel">
          <h2 className="h3">Received and used, by month</h2>
          <div className="mt-m"><BarChart data={series} aLabel="Received" bLabel="Used" /></div>
        </section>
        <section className="panel">
          <h2 className="h3">Children and causes</h2>
          <div className="mt-m"><HBars rows={[{ label: 'Given to children', value: o.personCollected }, { label: 'Given to causes', value: o.causeCollected }]} /></div>
          <div className="divider" />
          <div className="row between small"><span className="muted">Ledger records anchored</span><span>{o.ledgerAnchored} of {o.ledgerTotal}</span></div>
          <div className="mt-xs"><Bar parts={[{ pct: o.ledgerTotal ? (o.ledgerAnchored / o.ledgerTotal) * 100 : 0 }]} /></div>
        </section>
      </div>

      <section className="mt-xl">
        <h2 className="h2">Needs <em>attention.</em></h2>
        <div className="grid g3 mt-m">
          <div className="panel tight">
            <h3 className="h4">Approvals</h3>
            {pending.length === 0 ? <p className="small muted mt-s">Nothing waiting.</p> : (
              <ul className="col gap-xs small mt-s">{pending.slice(0, 4).map((u) => <li key={u.id} className="row between"><span className="clamp-2">{u.title}</span><span className="strong">{inr(u.amount)}</span></li>)}</ul>
            )}
            <Link to="/admin/approvals" className="link small" style={{ display: 'inline-block', marginTop: '1rem' }}>Review approvals</Link>
          </div>
          <div className="panel tight">
            <h3 className="h4">Coming up in 30 days</h3>
            {soon.length === 0 ? <p className="small muted mt-s">No milestones this month.</p> : (
              <ul className="col gap-xs small mt-s">{soon.slice(0, 5).map((m) => <li key={m.id} className="row between"><span className="clamp-2">{s.beneficiaries.find((b) => b.id === m.beneficiaryId)?.name}, {m.title}</span><span className="muted" style={{ whiteSpace: 'nowrap' }}>{relDay(m.date)}</span></li>)}</ul>
            )}
            {needsKit.length > 0 && <p className="tiny mt-s" style={{ color: 'var(--warn)' }}>{needsKit.length} birthday {needsKit.length === 1 ? 'kit has' : 'kits have'} no delivery planned.</p>}
            <Link to="/admin/milestones" className="link small" style={{ display: 'inline-block', marginTop: '1rem' }}>Open milestones</Link>
          </div>
          <div className="panel tight">
            <h3 className="h4">Deliveries in flight</h3>
            {inFlight.length === 0 ? <p className="small muted mt-s">None right now.</p> : (
              <ul className="col gap-xs small mt-s">{inFlight.slice(0, 5).map((d) => <li key={d.id} className="row between"><span className="clamp-2">{d.items[0]}{d.items.length > 1 ? ` +${d.items.length - 1}` : ''}</span><span className="muted" style={{ whiteSpace: 'nowrap' }}>{d.status.replace(/_/g, ' ')}</span></li>)}</ul>
            )}
            {notInvited.length > 0 && <p className="tiny mt-s" style={{ color: 'var(--warn)' }}>{notInvited.length} upcoming {notInvited.length === 1 ? 'occasion has' : 'occasions have'} no foundation invitation yet.</p>}
            <Link to="/admin/deliveries" className="link small" style={{ display: 'inline-block', marginTop: '1rem' }}>Open deliveries</Link>
          </div>
        </div>
      </section>

      <section className="mt-xl">
        <h2 className="h2">Every fund, <em>at a glance.</em></h2>
        <div className="table-wrap mt-m">
          <table className="table">
            <thead><tr><th>Fund</th><th className="num">Received</th><th className="num">Used</th><th className="num">Reserved</th><th className="num">Available</th><th style={{ minWidth: '8rem' }}>Goal</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.type + r.id}>
                  <td><Link className="link" to={targetPath(r.type, r.id)}>{r.name}</Link><div className="tiny muted">{r.type === 'person' ? 'Child' : 'Cause'}</div></td>
                  <td className="num">{inr(r.collected)}</td><td className="num">{inr(r.utilized)}</td><td className="num">{inr(r.reserved)}</td><td className="num">{inr(r.available)}</td>
                  <td><Bar parts={[{ pct: r.pct }]} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {DEMO_MODE && (
        <section className="mt-xl">
          <div className="notice">
            <b>Demo data.</b> Everything here lives in this browser. Started {fmtDate(s.users[0].createdAt)}.{' '}
            <button type="button" className="link" onClick={() => { if (window.confirm('Reset all demo data to the original sample?')) { resetData(); toast('Demo data reset'); } }}>Reset demo data</button>
          </div>
        </section>
      )}
    </div>
  );
}
