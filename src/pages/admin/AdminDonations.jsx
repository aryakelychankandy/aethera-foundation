import { useState } from 'react';
import AdminHead from '../../components/AdminHead.jsx';
import { Empty, Field, Modal, StatusTag, usePageTitle, IconPlus } from '../../components/ui.jsx';
import { LedgerPanel } from '../../components/domain.jsx';
import { useAuth } from '../../store/hooks.js';
import { recordOfflineDonation } from '../../store/store.js';
import { getTarget, targetName } from '../../store/selectors.js';
import { attempt } from '../../store/toast.js';
import { fmtDate, fmtDateTime, inr, toInputDate, fromInputDate } from '../../lib/format.js';

export default function AdminDonations() {
  usePageTitle('Donations');
  const { state: s, user } = useAuth();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState('all');
  const [open, setOpen] = useState(null);
  const [adding, setAdding] = useState(false);

  const rows = s.donations.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).filter((d) => {
    const text = `${d.donor.name} ${d.donor.email} ${d.id} ${d.certificate.id} ${d.gateway.paymentId} ${targetName(d.targetType, getTarget(s, d.targetType, d.targetId))}`.toLowerCase();
    return text.includes(q.trim().toLowerCase()) && (kind === 'all' || (kind === 'offline' ? d.channel === 'offline' : d.targetType === kind));
  });
  const total = rows.reduce((t, d) => t + d.amount, 0);

  return (
    <div className="wrap">
      <AdminHead
        title={<>Every gift, <em>recorded.</em></>}
        lead="Online payments arrive through Zoho Payments and are recorded automatically. Cash, cheque and bank-transfer gifts can be recorded here, with the same certificate and ledger record."
        actions={<button type="button" className="btn btn-md" onClick={() => setAdding(true)}><span className="row gap-xs"><IconPlus size={14} />Record offline gift</span></button>}
      />
      <div className="row-wrap between" style={{ marginBottom: '1.25rem' }}>
        <div className="row-wrap gap-xs">
          {[['all', 'All'], ['person', 'To children'], ['cause', 'To causes'], ['offline', 'Offline']].map(([k, l]) => <button key={k} type="button" className={`chip ${kind === k ? 'on' : ''}`} onClick={() => setKind(k)}>{l}</button>)}
        </div>
        <input className="input" style={{ maxWidth: '18rem', borderRadius: '9999px' }} type="search" placeholder="Search donor, payment ref, fund" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search donations" />
      </div>
      <p className="small muted" style={{ marginBottom: '0.75rem' }}>{rows.length} gifts, {inr(total)}</p>
      {rows.length === 0 ? <Empty title="No gifts match">Clear the search or filter to see everything.</Empty> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Date</th><th>Donor</th><th>For</th><th className="num">Amount</th><th>Channel</th><th>Ledger</th></tr></thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.id} className="click" onClick={() => setOpen(d)}>
                  <td>{fmtDate(d.createdAt)}</td>
                  <td>{d.donor.name}{d.anonymous && <span className="tag" style={{ marginLeft: '0.5rem' }}>Anonymous</span>}</td>
                  <td>{targetName(d.targetType, getTarget(s, d.targetType, d.targetId))}</td>
                  <td className="num">{inr(d.amount)}</td>
                  <td style={{ textTransform: 'capitalize' }}>{d.channel === 'offline' ? `Offline, ${d.gateway.method.replace('_', ' ')}` : d.gateway.method.replace('_', ' ')}</td>
                  <td><StatusTag status={d.ledger?.status || 'recorded'} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={Boolean(open)} onClose={() => setOpen(null)} title={open ? `Gift ${open.id}` : ''} wide>
        {open && (
          <div className="split even">
            <div>
              <h3 className="h4">Donor (private)</h3>
              <dl className="kv mt-s">
                <dt>Name</dt><dd>{open.donor.name}</dd><dt>Email</dt><dd>{open.donor.email || 'Not given'}</dd><dt>Mobile</dt><dd>{open.donor.phone || 'Not given'}</dd>
                <dt>Address</dt><dd>{[open.donor.address, open.donor.city, open.donor.state, open.donor.pincode].filter(Boolean).join(', ') || 'Not given'}</dd>
                <dt>PAN</dt><dd>{open.donor.pan || 'Not given'}</dd><dt>Shown publicly as</dt><dd>{open.anonymous ? 'Anonymous' : open.displayName}</dd>
                {open.dedication && <><dt>Dedication</dt><dd>{open.dedication}</dd></>}
                {open.message && <><dt>Message</dt><dd>{open.message}</dd></>}
              </dl>
              <h3 className="h4 mt-l">Payment</h3>
              <dl className="kv mt-s">
                <dt>Amount</dt><dd>{inr(open.amount)}</dd><dt>For</dt><dd>{targetName(open.targetType, getTarget(s, open.targetType, open.targetId))}</dd>
                <dt>Provider</dt><dd>{open.gateway.provider}</dd><dt>Reference</dt><dd className="hash">{open.gateway.paymentId}</dd><dt>Method</dt><dd style={{ textTransform: 'capitalize' }}>{open.gateway.method.replace('_', ' ')}</dd>
                <dt>Received</dt><dd>{fmtDateTime(open.createdAt)}</dd><dt>Certificate</dt><dd>{open.certificate.id}</dd>
              </dl>
            </div>
            <LedgerPanel type="donation" record={s.donations.find((x) => x.id === open.id)} />
          </div>
        )}
      </Modal>

      {adding && <OfflineForm onClose={() => setAdding(false)} adminId={user.id} />}
    </div>
  );
}

function OfflineForm({ onClose, adminId }) {
  const { state: s } = useAuth();
  const [f, setF] = useState({ name: '', email: '', phone: '', targetType: 'person', targetId: s.beneficiaries[0]?.id || '', amount: '', method: 'cash', reference: '', date: toInputDate(new Date().toISOString()), notes: '' });
  const [err, setErr] = useState({});
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const list = f.targetType === 'person' ? s.beneficiaries : s.causes;
  const save = async () => {
    const er = {};
    if (f.name.trim().length < 2) er.name = 'Enter the donor’s name.';
    if (!(Number(f.amount) > 0)) er.amount = 'Enter the amount received.';
    if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) er.email = 'Enter a valid email or leave blank.';
    setErr(er);
    if (Object.keys(er).length) return;
    const ok = await attempt(() => recordOfflineDonation({ targetType: f.targetType, targetId: f.targetId, amount: Number(f.amount), method: f.method, reference: f.reference.trim(), donor: { name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim() }, notes: f.notes.trim(), date: fromInputDate(f.date), adminId }), 'Offline gift recorded, certificate issued');
    if (ok) onClose();
  };
  return (
    <Modal open onClose={onClose} title="Record an offline gift" footer={<><button type="button" className="btn btn-outline btn-md" onClick={onClose}>Cancel</button><button type="button" className="btn btn-md" onClick={save}>Record gift</button></>}>
      <div className="form-grid two">
        <Field label="Donor name" error={err.name}><input className={`input ${err.name ? 'invalid' : ''}`} value={f.name} onChange={set('name')} /></Field>
        <Field label="Email (optional)" error={err.email} hint="If it matches an account, the gift appears on their dashboard."><input className="input" value={f.email} onChange={set('email')} /></Field>
        <Field label="Mobile (optional)"><input className="input" value={f.phone} onChange={set('phone')} /></Field>
        <Field label="Amount received (₹)" error={err.amount}><input className={`input ${err.amount ? 'invalid' : ''}`} inputMode="numeric" value={f.amount} onChange={set('amount')} /></Field>
        <Field label="Given to"><select className="select" value={f.targetType} onChange={(e) => setF((x) => ({ ...x, targetType: e.target.value, targetId: (e.target.value === 'person' ? s.beneficiaries : s.causes)[0]?.id || '' }))}><option value="person">A child</option><option value="cause">A cause</option></select></Field>
        <Field label="Who"><select className="select" value={f.targetId} onChange={set('targetId')}>{list.map((x) => <option key={x.id} value={x.id}>{f.targetType === 'person' ? x.name : x.title}</option>)}</select></Field>
        <Field label="Method"><select className="select" value={f.method} onChange={set('method')}><option value="cash">Cash</option><option value="cheque">Cheque</option><option value="bank_transfer">Bank transfer</option><option value="other">Other</option></select></Field>
        <Field label="Reference (cheque or transfer no.)"><input className="input" value={f.reference} onChange={set('reference')} /></Field>
        <Field label="Date received"><input className="input" type="date" value={f.date} onChange={set('date')} /></Field>
        <Field className="span-2" label="Notes"><input className="input" value={f.notes} onChange={set('notes')} /></Field>
      </div>
    </Modal>
  );
}
