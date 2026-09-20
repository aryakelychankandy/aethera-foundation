import { Link } from 'react-router-dom';
import { BarChart, Bar, HBars, Stat, usePageTitle } from '../components/ui.jsx';
import { UtilEntry } from '../components/UtilEntry.jsx';
import { useStore } from '../store/hooks.js';
import { monthlySeries, overall, targetRows, targetPath, utilByCategory } from '../store/selectors.js';
import { inr, inrCompact } from '../lib/format.js';

export default function Transparency() {
  usePageTitle('Transparency');
  const s = useStore();
  const o = overall(s);
  const series = monthlySeries(s).map((m) => ({ label: m.label, a: m.collected, b: m.utilized }));
  const cats = utilByCategory(s);
  const rows = targetRows(s).filter((r) => (r.type === 'person' ? s.beneficiaries.find((b) => b.id === r.id)?.status === 'published' : s.causes.find((c) => c.id === r.id)?.status === 'published'));
  const recent = s.utilizations.filter((u) => u.status === 'approved').sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5);

  return (
    <div className="wrap">
      <header className="page-head">
        <h1 className="title animate-fade-rise">Nothing hidden. <em>Everything counted.</em></h1>
        <p className="lead animate-fade-rise-delay">Live figures for every rupee received and used. Each approved spend was entered by one person, approved by another, and fingerprinted on the ledger.</p>
      </header>

      <div className="grid g4" style={{ gap: '2rem' }}>
        <Stat value={inrCompact(o.collected)} label="received from donors" sub={`${o.donationCount} gifts from ${o.donors} donors`} />
        <Stat value={inrCompact(o.utilized)} label="used, with proof" sub={`${Math.round(o.collected ? (o.utilized / o.collected) * 100 : 0)}% of what was received`} />
        <Stat value={inrCompact(o.available + o.reserved)} label="held for upcoming use" sub={`${inrCompact(o.reserved)} awaiting approval`} />
        <Stat value={`${o.ledgerAnchored}/${o.ledgerTotal}`} label="records anchored on Polygon" sub="each one verifiable" />
      </div>

      <div className="split mt-xl">
        <section className="panel">
          <h2 className="h3">Received and used, by month</h2>
          <div className="mt-m"><BarChart data={series} aLabel="Received" bLabel="Used" /></div>
        </section>
        <section className="panel">
          <h2 className="h3">Where the money went</h2>
          <div className="mt-m"><HBars rows={cats} /></div>
        </section>
      </div>

      <section className="mt-xl">
        <h2 className="h2">Every fund, <em>one line each.</em></h2>
        <div className="table-wrap mt-m">
          <table className="table">
            <thead><tr><th>Fund</th><th className="num">Received</th><th className="num">Used</th><th className="num">Held</th><th style={{ minWidth: '9rem' }}>Progress to goal</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.type + r.id}>
                  <td><Link className="link" to={targetPath(r.type, r.id)}>{r.name}</Link><div className="tiny muted">{r.type === 'person' ? 'Child' : 'Cause'}</div></td>
                  <td className="num">{inr(r.collected)}</td>
                  <td className="num">{inr(r.utilized)}</td>
                  <td className="num">{inr(r.available + r.reserved)}</td>
                  <td><Bar parts={[{ pct: r.pct }]} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-xl">
        <h2 className="h2">Latest <em>approved spend.</em></h2>
        <div className="col gap-m mt-m">{recent.map((u) => <UtilEntry key={u.id} u={u} showFund />)}</div>
      </section>

      <section className="mt-xl">
        <div className="panel soft">
          <h2 className="h3">How the proof works</h2>
          <div className="grid g3 mt-m">
            <div><h4 className="h4">1. Fingerprint</h4><p className="small muted mt-xs">Each donation, approved spend, delivery and milestone becomes a small record of IDs and amounts. A SHA-256 hash of it is its fingerprint.</p></div>
            <div><h4 className="h4">2. Record and anchor</h4><p className="small muted mt-xs">The fingerprint is written to a confidential ledger, then anchored on the Polygon blockchain so no one can quietly change history.</p></div>
            <div><h4 className="h4">3. Verify</h4><p className="small muted mt-xs">Anyone can recompute a record’s fingerprint and compare it. Names and documents never leave private storage, only fingerprints do.</p></div>
          </div>
          <div className="mt-m"><Link to="/verify" className="btn btn-md">Verify a record</Link></div>
        </div>
      </section>
    </div>
  );
}
