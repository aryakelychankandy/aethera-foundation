import { useState } from 'react';
import AdminHead from '../../components/AdminHead.jsx';
import { Field, usePageTitle, IconPlus, IconClose } from '../../components/ui.jsx';
import { TitleBadge } from '../../components/domain.jsx';
import { useAuth } from '../../store/hooks.js';
import { saveDonorTitles } from '../../store/store.js';
import { donorDonations, donorTotal, titleForAmount } from '../../store/selectors.js';
import { attempt } from '../../store/toast.js';
import { fmtDate, inr } from '../../lib/format.js';

export default function AdminDonors() {
  usePageTitle('Donors');
  const { state: s } = useAuth();
  const donors = s.users.filter((u) => u.role === 'donor').map((u) => ({ u, total: donorTotal(s, u.id), count: donorDonations(s, u.id).length })).sort((a, b) => b.total - a.total);
  const [titles, setTitles] = useState(() => s.donorTitles.map((t) => ({ ...t })));
  const patch = (id, p) => setTitles((ts) => ts.map((t) => (t.id === id ? { ...t, ...p } : t)));

  return (
    <div className="wrap">
      <AdminHead title={<>Donors, <em>and their titles.</em></>} lead="Donors earn a title from their lifetime giving. Titles appear on their dashboard, certificates and supporter lists, including anonymous ones." />

      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Donor</th><th>City</th><th>Joined</th><th className="num">Gifts</th><th className="num">Lifetime giving</th><th>Title</th></tr></thead>
          <tbody>
            {donors.map(({ u, total, count }) => (
              <tr key={u.id}><td className="strong">{u.name}<div className="tiny muted">{u.email}</div></td><td>{u.city}</td><td>{fmtDate(u.createdAt)}</td><td className="num">{count}</td><td className="num">{inr(total)}</td><td><TitleBadge title={titleForAmount(s, total).current} solid={false} /></td></tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="mt-xl">
        <h2 className="h2">Title <em>ladder.</em></h2>
        <p className="muted small mt-s" style={{ maxWidth: '36rem' }}>Each title starts at a lifetime-giving amount. Changes apply to everyone immediately.</p>
        <div className="col gap-s mt-m">
          {titles.slice().sort((a, b) => Number(a.min) - Number(b.min)).map((t) => (
            <div key={t.id} className="panel tight">
              <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(11rem, 1fr))', alignItems: 'end' }}>
                <Field label="Title name"><input className="input" value={t.name} onChange={(e) => patch(t.id, { name: e.target.value })} /></Field>
                <Field label="From lifetime giving (₹)"><input className="input" inputMode="numeric" value={t.min} onChange={(e) => patch(t.id, { min: e.target.value.replace(/[^\d]/g, '') })} /></Field>
                <Field label="Line shown to the donor"><input className="input" value={t.blurb} onChange={(e) => patch(t.id, { blurb: e.target.value })} /></Field>
                <div><button type="button" className="btn btn-outline btn-sm" onClick={() => setTitles((ts) => ts.filter((x) => x.id !== t.id))} aria-label={`Remove ${t.name}`}><span className="row gap-xs"><IconClose size={12} />Remove</span></button></div>
              </div>
            </div>
          ))}
        </div>
        <div className="row-wrap mt-m">
          <button type="button" className="btn btn-outline btn-md" onClick={() => setTitles((ts) => [...ts, { id: 't' + Math.random().toString(36).slice(2, 7), name: '', min: '', blurb: '' }])}><span className="row gap-xs"><IconPlus size={14} />Add title</span></button>
          <button type="button" className="btn btn-md" onClick={() => attempt(() => saveDonorTitles(titles), 'Titles saved')}>Save titles</button>
        </div>
      </section>
    </div>
  );
}
