import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Avatar, Bar, Empty, Field, Portrait, Seg, Stat, StatusTag, usePageTitle } from '../components/ui.jsx';
import { DeliveryMini, DeliveryTracker, TitleBadge } from '../components/domain.jsx';
import { useAuth, useNow } from '../store/hooks.js';
import { updateProfile } from '../store/store.js';
import { attempt } from '../store/toast.js';
import {
  allocationFor, donorDeliveries, donorDonations, donorFeed, donorTitle, donorTotal, getTarget, nextMilestone, targetName, targetPath,
} from '../store/selectors.js';
import { fmtDate, firstName, inr, relDay, relTime } from '../lib/format.js';

const TABS = [['overview', 'Overview'], ['donations', 'Donations'], ['impact', 'Impact'], ['certificates', 'Certificates'], ['deliveries', 'Deliveries'], ['profile', 'Profile']];

function useSummary(s, user) {
  const dons = donorDonations(s, user.id).slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const groups = {};
  dons.forEach((d) => {
    const k = `${d.targetType}:${d.targetId}`;
    const a = allocationFor(s, d);
    const g = groups[k] || (groups[k] = { type: d.targetType, id: d.targetId, given: 0, used: 0, held: 0, spends: [], last: d.createdAt });
    g.given += d.amount; g.used += a.used; g.held += a.held;
    a.slices.forEach((sl) => g.spends.push({ title: sl.utilization.title, amount: sl.amount, date: sl.utilization.date }));
  });
  return { dons, groups: Object.values(groups) };
}

export default function Dashboard() {
  usePageTitle('Your journey');
  const { user, state: s } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some(([k]) => k === params.get('tab')) ? params.get('tab') : 'overview';
  const now = useNow();
  const navigate = useNavigate();
  const { dons, groups } = useSummary(s, user);
  const total = donorTotal(s, user.id);
  const title = donorTitle(s, user.id);
  const feed = donorFeed(s, user.id);
  const deliveries = donorDeliveries(s, user.id);
  const people = groups.filter((g) => g.type === 'person');
  const upcoming = people.map((g) => ({ b: getTarget(s, 'person', g.id), m: nextMilestone(s, g.id) })).filter((x) => x.b && x.m);

  return (
    <div className="wrap">
      <header className="page-head">
        <h1 className="title animate-fade-rise">Welcome back, <em>{firstName(user.name)}.</em></h1>
        <p className="lead animate-fade-rise-delay">Here is what your giving has done, and what is coming up next for the people you support.</p>
        <div className="actions animate-fade-rise-delay-2">
          <Seg label="Dashboard sections" value={tab} onChange={(v) => setParams(v === 'overview' ? {} : { tab: v })} options={TABS.map(([value, label]) => ({ value, label }))} />
          <Link to="/donate" className="btn btn-md">Give again</Link>
        </div>
      </header>

      {tab === 'overview' && (
        <div className="col gap-l">
          <div className="grid g2" style={{ alignItems: 'stretch' }}>
            <div className="panel ink">
              <div className="row between"><span className="small muted">Your title</span><TitleBadge title={title.current} solid={false} /></div>
              <div className="serif mt-s" style={{ fontSize: '3.5rem', lineHeight: 1, letterSpacing: '-0.03em' }}>{title.current ? title.current.name : 'Not yet'}</div>
              <p className="muted small mt-s">{title.current ? title.current.blurb : 'Make your first gift to earn your first title.'}</p>
              {title.next ? (
                <div className="mt-m">
                  <div className="bar" style={{ background: 'rgba(255,255,255,0.2)' }}><i style={{ width: `${title.progress}%`, background: '#fff' }} /></div>
                  <p className="tiny muted mt-xs">{inr(title.next.min - total)} more to become a {title.next.name}.</p>
                </div>
              ) : <p className="tiny muted mt-m">You have reached the highest title.</p>}
            </div>
            <div className="panel">
              <div className="grid g2" style={{ gap: '1.5rem' }}>
                <Stat value={inr(total)} label="given in total" />
                <Stat value={people.length} label={people.length === 1 ? 'child supported' : 'children supported'} />
                <Stat value={groups.length - people.length} label="causes supported" />
                <Stat value={dons.length} label="certificates" />
              </div>
            </div>
          </div>

          <div className="split">
            <section>
              <h2 className="h3">Latest from your gifts</h2>
              {feed.length === 0 ? <div className="mt-m"><Empty title="Nothing yet" action={<Link to="/causes" className="btn btn-md">Choose a cause</Link>}>Updates appear here as soon as the foundation spends from a fund you supported.</Empty></div> : (
                <div className="log mt-s">
                  {feed.map((f, i) => (
                    <Link key={i} to={f.to} className="log-item link-card" style={{ borderRadius: 0 }}>
                      <div className="muted small">{relTime(f.at, now)}</div>
                      <div className="small">{f.text}</div>
                    </Link>
                  ))}
                </div>
              )}
            </section>
            <aside className="col gap-l">
              <section>
                <h2 className="h3">Coming up</h2>
                <div className="col gap-s mt-s">
                  {upcoming.length === 0 && <p className="muted small">Give to a child to follow their milestones here.</p>}
                  {upcoming.map(({ b, m }) => (
                    <Link key={m.id} to={`/beneficiaries/${b.id}`} className="tile link-card row gap-m">
                      <div style={{ width: '2.75rem' }}><Portrait item={b} ratio="r-1" round="round-full" /></div>
                      <div className="grow"><div className="strong small">{b.name}, {m.title}</div><div className="tiny muted">{fmtDate(m.date)}, {relDay(m.date)}</div></div>
                    </Link>
                  ))}
                </div>
              </section>
              {deliveries.filter((d) => d.status !== 'delivered').length > 0 && (
                <section>
                  <h2 className="h3">On the way</h2>
                  <div className="col gap-s mt-s">{deliveries.filter((d) => d.status !== 'delivered').map((d) => <DeliveryMini key={d.id} d={d} />)}</div>
                </section>
              )}
            </aside>
          </div>
        </div>
      )}

      {tab === 'donations' && (
        dons.length === 0 ? <Empty title="No donations yet" action={<Link to="/donate" className="btn btn-md">Make your first gift</Link>}>Your gifts, receipts and ledger records will be listed here.</Empty> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Date</th><th>Given to</th><th className="num">Amount</th><th>Method</th><th>Ledger</th></tr></thead>
              <tbody>
                {dons.map((d) => (
                  <tr key={d.id} className="click" onClick={() => navigate(`/dashboard/donations/${d.id}`)}>
                    <td>{fmtDate(d.createdAt)}</td>
                    <td><Link className="link" to={`/dashboard/donations/${d.id}`} onClick={(e) => e.stopPropagation()}>{targetName(d.targetType, getTarget(s, d.targetType, d.targetId))}</Link></td>
                    <td className="num">{inr(d.amount)}</td>
                    <td style={{ textTransform: 'capitalize' }}>{d.gateway.method.replace('_', ' ')}</td>
                    <td><StatusTag status={d.ledger?.status || 'recorded'} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === 'impact' && (
        groups.length === 0 ? <Empty title="No impact to show yet">Once you give, you will see exactly what your rupees paid for.</Empty> : (
          <div className="grid g2">
            {groups.map((g) => {
              const t = getTarget(s, g.type, g.id);
              return (
                <div className="panel" key={`${g.type}${g.id}`}>
                  <div className="row gap-m">
                    <div style={{ width: '4rem' }}>{t && <Portrait item={t} ratio="r-1" round="round-md" />}</div>
                    <div className="grow"><Link to={targetPath(g.type, g.id)} className="h4 link-quiet">{targetName(g.type, t)}</Link><div className="small muted">You gave {inr(g.given)}</div></div>
                  </div>
                  <div className="mt-m"><Bar parts={[{ pct: g.given ? (g.used / g.given) * 100 : 0 }]} /></div>
                  <div className="row between small mt-xs"><span>{inr(g.used)} used</span><span className="muted">{inr(g.held)} held for upcoming use</span></div>
                  {g.spends.length > 0 && (
                    <ul className="col gap-xs small mt-m">
                      {g.spends.slice(0, 4).map((sp, i) => <li key={i} className="row between" style={{ gap: '1rem' }}><span className="muted clamp-2">{sp.title}</span><span className="strong" style={{ whiteSpace: 'nowrap' }}>{inr(sp.amount)}</span></li>)}
                      {g.spends.length > 4 && <li className="muted tiny">and {g.spends.length - 4} more</li>}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}

      {tab === 'certificates' && (
        dons.length === 0 ? <Empty title="No certificates yet">A certificate is issued for every gift.</Empty> : (
          <div className="grid g3">
            {dons.map((d) => (
              <div key={d.id} className="panel col gap-s">
                <div className="row between"><span className="tag">{d.certificate.id}</span><span className="tiny muted">{fmtDate(d.createdAt)}</span></div>
                <div className="serif" style={{ fontSize: '2.25rem', lineHeight: 1 }}>{inr(d.amount)}</div>
                <div className="small muted">to {targetName(d.targetType, getTarget(s, d.targetType, d.targetId))}</div>
                <div className="row-wrap mt-s">
                  <Link to={`/certificate/${d.id}`} className="btn btn-sm">View</Link>
                  <Link to={`/verify/${d.certificate.id}`} className="btn btn-outline btn-sm">Verify</Link>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'deliveries' && (
        deliveries.length === 0 ? <Empty title="No deliveries yet">Birthday kits and other deliveries funded by your gifts will be tracked here.</Empty> : (
          <div className="col gap-m">
            {deliveries.map((d) => (
              <Link to={`/track/${d.code}`} key={d.id} className="panel link-card col gap-m">
                <div className="row between start">
                  <div><h3 className="h4">{d.items.join(', ')}</h3><p className="small muted mt-xs">For {s.beneficiaries.find((b) => b.id === d.beneficiaryId)?.name}, {d.code}</p></div>
                  <StatusTag status={d.status} />
                </div>
                <DeliveryTracker delivery={d} />
              </Link>
            ))}
          </div>
        )
      )}

      {tab === 'profile' && <ProfileForm user={user} />}
    </div>
  );
}

function ProfileForm({ user }) {
  const [f, setF] = useState({ name: user.name, phone: user.phone || '', address: user.address || '', city: user.city || '', state: user.state || '', pincode: user.pincode || '', pan: user.pan || '', displayName: user.displayName || user.name, anonymousDefault: Boolean(user.anonymousDefault) });
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const save = (e) => { e.preventDefault(); attempt(() => updateProfile(user.id, { ...f, pan: f.pan.toUpperCase() }), 'Profile saved'); };
  return (
    <form className="panel narrow" onSubmit={save}>
      <div className="row gap-m"><Avatar name={user.name} size="" /><div><div className="h4">{user.name}</div><div className="small muted">{user.email}</div></div></div>
      <div className="form-grid two mt-l">
        <Field label="Full name"><input className="input" value={f.name} onChange={set('name')} /></Field>
        <Field label="Mobile number"><input className="input" value={f.phone} onChange={set('phone')} /></Field>
        <Field className="span-2" label="Address"><input className="input" value={f.address} onChange={set('address')} /></Field>
        <Field label="City"><input className="input" value={f.city} onChange={set('city')} /></Field>
        <Field label="State"><input className="input" value={f.state} onChange={set('state')} /></Field>
        <Field label="Pincode"><input className="input" value={f.pincode} onChange={set('pincode')} /></Field>
        <Field label="PAN"><input className="input" value={f.pan} onChange={(e) => setF((x) => ({ ...x, pan: e.target.value.toUpperCase() }))} maxLength={10} /></Field>
        <Field className="span-2" label="Name shown publicly" hint="Shown on supporter lists unless you give anonymously."><input className="input" value={f.displayName} onChange={set('displayName')} /></Field>
        <label className="check span-2"><input type="checkbox" checked={f.anonymousDefault} onChange={set('anonymousDefault')} /><span>Give anonymously by default</span></label>
      </div>
      <button type="submit" className="btn btn-md mt-l">Save changes</button>
    </form>
  );
}
