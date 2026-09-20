import { useState } from 'react';
import AdminHead from '../../components/AdminHead.jsx';
import { Empty, Field, Modal, StatusTag, usePageTitle, IconPlus } from '../../components/ui.jsx';
import { LedgerPanel, ProofGallery, ProofPicker } from '../../components/domain.jsx';
import { useAuth } from '../../store/hooks.js';
import { createUtilization } from '../../store/store.js';
import { getTarget, milestonesFor, targetName, totalsFor } from '../../store/selectors.js';
import { attempt } from '../../store/toast.js';
import { UTILIZATION_CATEGORIES } from '../../config/app.js';
import { fmtDate, inr, toInputDate, fromInputDate } from '../../lib/format.js';

export default function AdminUtilization() {
  usePageTitle('Fund use');
  const { state: s, user } = useAuth();
  const [status, setStatus] = useState('all');
  const [open, setOpen] = useState(null);
  const [adding, setAdding] = useState(false);
  const rows = s.utilizations.slice().sort((a, b) => new Date(b.date) - new Date(a.date)).filter((u) => status === 'all' || u.status === status);
  const name = (id) => s.users.find((x) => x.id === id)?.name || 'Unknown';

  return (
    <div className="wrap">
      <AdminHead
        title={<>Fund use, <em>with proof.</em></>}
        lead="Log every spend with its invoices and photos. It counts publicly only after a different person, a checker, approves it. That approval is what writes it to the ledger."
        actions={<button type="button" className="btn btn-md" onClick={() => setAdding(true)}><span className="row gap-xs"><IconPlus size={14} />Log fund use</span></button>}
      />
      <div className="row-wrap gap-xs" style={{ marginBottom: '1.25rem' }}>
        {[['all', 'All'], ['pending', 'Awaiting approval'], ['approved', 'Approved'], ['rejected', 'Rejected']].map(([k, l]) => <button key={k} type="button" className={`chip ${status === k ? 'on' : ''}`} onClick={() => setStatus(k)}>{l}</button>)}
      </div>
      {rows.length === 0 ? <Empty title="No entries here">Nothing matches this filter.</Empty> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Date</th><th>Entry</th><th>Paid from</th><th className="num">Amount</th><th>Logged by</th><th>Status</th></tr></thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id} className="click" onClick={() => setOpen(u.id)}>
                  <td>{fmtDate(u.date)}</td><td className="strong">{u.title}<div className="tiny muted">{u.category}</div></td>
                  <td>{targetName(u.targetType, getTarget(s, u.targetType, u.targetId))}</td><td className="num">{inr(u.amount)}</td><td>{name(u.makerId)}</td><td><StatusTag status={u.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={Boolean(open)} onClose={() => setOpen(null)} title={s.utilizations.find((x) => x.id === open)?.title || ''} wide>
        {open && (() => {
          const u = s.utilizations.find((x) => x.id === open);
          if (!u) return null;
          return (
            <div className="split even">
              <div className="col gap-m">
                <div className="row-wrap gap-s"><StatusTag status={u.status} /><span className="tag">{u.category}</span></div>
                <dl className="kv">
                  <dt>Amount</dt><dd>{inr(u.amount)}</dd><dt>Paid from</dt><dd>{targetName(u.targetType, getTarget(s, u.targetType, u.targetId))}</dd>
                  <dt>Date</dt><dd>{fmtDate(u.date)}</dd><dt>Logged by</dt><dd>{name(u.makerId)}</dd>
                  {u.checkerId && <><dt>Decided by</dt><dd>{name(u.checkerId)}</dd></>}
                  {u.rejectReason && <><dt>Reason</dt><dd>{u.rejectReason}</dd></>}
                </dl>
                {u.description && <p className="small muted">{u.description}</p>}
                <ProofGallery proofs={u.proofs} />
              </div>
              {u.ledger ? <LedgerPanel type="utilization" record={u} /> : <div className="notice">Not on the ledger yet. Approval by a checker writes it.</div>}
            </div>
          );
        })()}
      </Modal>
      {adding && <UtilForm onClose={() => setAdding(false)} userId={user.id} />}
    </div>
  );
}

function UtilForm({ onClose, userId }) {
  const { state: s } = useAuth();
  const [f, setF] = useState({ source: `person:${s.beneficiaries[0]?.id}`, beneficiaryId: '', milestoneId: '', amount: '', category: 'Education', title: '', description: '', date: toInputDate(new Date().toISOString()), proofs: [] });
  const [err, setErr] = useState({});
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const [type, id] = f.source.split(':');
  const totals = totalsFor(s, type, id);
  const benId = type === 'person' ? id : f.beneficiaryId;
  const miles = benId ? milestonesFor(s, benId) : [];

  const save = async () => {
    const er = {};
    if (f.title.trim().length < 3) er.title = 'Give this spend a clear title.';
    const amt = Number(f.amount);
    if (!(amt > 0)) er.amount = 'Enter the amount spent.';
    else if (amt > totals.available) er.amount = `Only ${inr(totals.available)} is available in this fund.`;
    if (f.proofs.length === 0) er.proofs = 'Add at least one invoice or photo as proof.';
    setErr(er);
    if (Object.keys(er).length) return;
    const ok = await attempt(() => createUtilization({ targetType: type, targetId: id, beneficiaryId: benId || null, amount: amt, category: f.category, title: f.title.trim(), description: f.description.trim(), date: fromInputDate(f.date), proofs: f.proofs, milestoneId: f.milestoneId || null, makerId: userId }), 'Sent to a checker for approval');
    if (ok) onClose();
  };

  return (
    <Modal open onClose={onClose} title="Log fund use" wide footer={<><button type="button" className="btn btn-outline btn-md" onClick={onClose}>Cancel</button><button type="button" className="btn btn-md" onClick={save}>Send for approval</button></>}>
      <div className="form-grid two">
        <Field className="span-2" label="Paid from" hint={`Available now: ${inr(totals.available)} (received ${inr(totals.collected)}, used ${inr(totals.utilized)}, reserved ${inr(totals.reserved)})`}>
          <select className="select" value={f.source} onChange={(e) => setF((x) => ({ ...x, source: e.target.value, milestoneId: '', beneficiaryId: '' }))}>
            <optgroup label="Children">{s.beneficiaries.map((b) => <option key={b.id} value={`person:${b.id}`}>{b.name}</option>)}</optgroup>
            <optgroup label="Causes">{s.causes.map((c) => <option key={c.id} value={`cause:${c.id}`}>{c.title}</option>)}</optgroup>
          </select>
        </Field>
        {type === 'cause' && (
          <Field className="span-2" label="For a specific child (optional)" hint="For example, a birthday kit paid from the birthdays fund.">
            <select className="select" value={f.beneficiaryId} onChange={(e) => setF((x) => ({ ...x, beneficiaryId: e.target.value, milestoneId: '' }))}><option value="">No one in particular</option>{s.beneficiaries.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
          </Field>
        )}
        <Field className="span-2" label="Title" error={err.title}><input className={`input ${err.title ? 'invalid' : ''}`} value={f.title} onChange={set('title')} placeholder="Term 3 school fees" /></Field>
        <Field label="Amount (₹)" error={err.amount}><input className={`input ${err.amount ? 'invalid' : ''}`} inputMode="numeric" value={f.amount} onChange={set('amount')} /></Field>
        <Field label="Category"><select className="select" value={f.category} onChange={set('category')}>{UTILIZATION_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Date of spend"><input className="input" type="date" value={f.date} onChange={set('date')} /></Field>
        <Field label="Linked milestone (optional)"><select className="select" value={f.milestoneId} onChange={set('milestoneId')} disabled={!benId}><option value="">None</option>{miles.map((m) => <option key={m.id} value={m.id}>{m.title}, {fmtDate(m.date)}</option>)}</select></Field>
        <Field className="span-2" label="What was bought and why"><textarea className="textarea" value={f.description} onChange={set('description')} /></Field>
        <div className="span-2"><ProofPicker value={f.proofs} onChange={(v) => setF((x) => ({ ...x, proofs: v }))} />{err.proofs && <p className="error mt-xs">{err.proofs}</p>}</div>
      </div>
    </Modal>
  );
}
