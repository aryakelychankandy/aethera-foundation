import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AdminHead from '../../components/AdminHead.jsx';
import { Empty, Field, Modal, StatusTag, usePageTitle, IconPlus } from '../../components/ui.jsx';
import { DeliveryLog, DeliveryTracker, ImagePicker } from '../../components/domain.jsx';
import { useAuth, useNow } from '../../store/hooks.js';
import { addDeliveryEvent, createDelivery } from '../../store/store.js';
import { deliveryIndex, getTarget, milestonesFor, targetName } from '../../store/selectors.js';
import { attempt } from '../../store/toast.js';
import { BIRTHDAY_PROGRAMME, DELIVERY_PARTNERS, DELIVERY_STATUSES } from '../../config/app.js';
import { sha256 } from '../../lib/sha256.js';
import { fmtDate, inr, toInputDate, fromInputDate } from '../../lib/format.js';

export default function AdminDeliveries() {
  usePageTitle('Deliveries');
  const { state: s, user } = useAuth();
  const [params, setParams] = useSearchParams();
  const now = useNow(15000);
  const [filter, setFilter] = useState('active');
  const [openId, setOpenId] = useState(null);
  const [creating, setCreating] = useState(params.get('milestone') ? { milestoneId: params.get('milestone') } : null);
  const rows = s.deliveries.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).filter((d) => filter === 'all' || (filter === 'active' ? d.status !== 'delivered' : d.status === 'delivered'));
  const bname = (id) => s.beneficiaries.find((b) => b.id === id)?.name || 'Removed';
  const close = () => { setCreating(null); if (params.get('milestone')) setParams({}); };

  return (
    <div className="wrap">
      <AdminHead
        title={<>Deliveries, <em>tracked to the door.</em></>}
        lead="Update a delivery here and donors and families see the change live on their tracking page. Real GPS or partner updates would post into this same event log."
        actions={<button type="button" className="btn btn-md" onClick={() => setCreating({})}><span className="row gap-xs"><IconPlus size={14} />Plan delivery</span></button>}
      />
      <div className="row-wrap gap-xs" style={{ marginBottom: '1.25rem' }}>
        {[['active', 'In progress'], ['delivered', 'Delivered'], ['all', 'All']].map(([k, l]) => <button key={k} type="button" className={`chip ${filter === k ? 'on' : ''}`} onClick={() => setFilter(k)}>{l}</button>)}
      </div>
      {rows.length === 0 ? <Empty title="No deliveries here">Plan a delivery from a milestone or with the button above.</Empty> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Code</th><th>For</th><th>Items</th><th>Partner</th><th>Expected</th><th>Status</th></tr></thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.id} className="click" onClick={() => setOpenId(d.id)}>
                  <td>{d.code}</td><td className="strong">{bname(d.beneficiaryId)}</td><td>{d.items.join(', ')}</td><td>{d.partner}</td><td>{fmtDate(d.eta)}</td><td><StatusTag status={d.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {openId && <DeliveryDetail id={openId} now={now} onClose={() => setOpenId(null)} />}
      {creating && <PlanForm initial={creating} makerId={user.id} onClose={close} />}
    </div>
  );
}

function PlanForm({ initial, makerId, onClose }) {
  const { state: s } = useAuth();
  const m0 = initial.milestoneId ? s.milestones.find((m) => m.id === initial.milestoneId) : null;
  const birthdays = s.causes.find((c) => c.id === 'c_birthdays');
  const [f, setF] = useState({
    beneficiaryId: m0?.beneficiaryId || s.beneficiaries[0]?.id || '', milestoneId: m0?.id || '',
    items: (m0?.type === 'birthday' ? BIRTHDAY_PROGRAMME.kit : []).join('\n'), partner: DELIVERY_PARTNERS[0],
    eta: toInputDate(m0?.date || new Date(Date.now() + 3 * 86400000).toISOString()),
    cost: m0?.type === 'birthday' ? String(BIRTHDAY_PROGRAMME.estimatedCost) : '', source: birthdays && m0?.type === 'birthday' ? 'cause:c_birthdays' : `person:${m0?.beneficiaryId || s.beneficiaries[0]?.id}`,
  });
  const [err, setErr] = useState({});
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const miles = f.beneficiaryId ? milestonesFor(s, f.beneficiaryId).filter((m) => m.status !== 'completed') : [];
  const cost = Number(f.cost) || 0;

  const save = async () => {
    const items = f.items.split('\n').map((x) => x.trim()).filter(Boolean);
    const er = {};
    if (!items.length) er.items = 'List at least one item, one per line.';
    if (!f.eta) er.eta = 'Choose the expected date.';
    setErr(er);
    if (Object.keys(er).length) return;
    const [tt, ti] = f.source.split(':');
    const ok = await attempt(() => createDelivery({ beneficiaryId: f.beneficiaryId, milestoneId: f.milestoneId || null, items, partner: f.partner, eta: fromInputDate(f.eta), cost, fundSource: cost > 0 ? { targetType: tt, targetId: ti } : null, makerId }), cost > 0 ? 'Delivery planned. Its cost was sent for approval.' : 'Delivery planned');
    if (ok) onClose();
  };

  return (
    <Modal open onClose={onClose} title="Plan a delivery" wide footer={<><button type="button" className="btn btn-outline btn-md" onClick={onClose}>Cancel</button><button type="button" className="btn btn-md" onClick={save}>Plan delivery</button></>}>
      <div className="form-grid two">
        <Field label="For"><select className="select" value={f.beneficiaryId} onChange={(e) => setF((x) => ({ ...x, beneficiaryId: e.target.value, milestoneId: '' }))}>{s.beneficiaries.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
        <Field label="Milestone (optional)"><select className="select" value={f.milestoneId} onChange={set('milestoneId')}><option value="">None</option>{miles.map((m) => <option key={m.id} value={m.id}>{m.title}, {fmtDate(m.date)}</option>)}</select></Field>
        <Field className="span-2" label="Items, one per line" error={err.items}><textarea className={`textarea ${err.items ? 'invalid' : ''}`} value={f.items} onChange={set('items')} /></Field>
        <Field label="Delivered by"><select className="select" value={f.partner} onChange={set('partner')}>{DELIVERY_PARTNERS.map((p) => <option key={p}>{p}</option>)}</select></Field>
        <Field label="Expected on" error={err.eta}><input className="input" type="date" value={f.eta} onChange={set('eta')} /></Field>
        <Field label="Cost (₹, optional)" hint="If set, an entry is sent to a checker for approval."><input className="input" inputMode="numeric" value={f.cost} onChange={set('cost')} /></Field>
        {cost > 0 && (
          <Field label="Paid from">
            <select className="select" value={f.source} onChange={set('source')}>
              <optgroup label="Children">{s.beneficiaries.map((b) => <option key={b.id} value={`person:${b.id}`}>{b.name}</option>)}</optgroup>
              <optgroup label="Causes">{s.causes.map((c) => <option key={c.id} value={`cause:${c.id}`}>{c.title}</option>)}</optgroup>
            </select>
          </Field>
        )}
      </div>
      {cost > 0 && <p className="tiny muted mt-m">Paid from {targetName(f.source.split(':')[0], getTarget(s, f.source.split(':')[0], f.source.split(':')[1]))}. Add invoices to the entry under Fund use before it is approved.</p>}
    </Modal>
  );
}

function DeliveryDetail({ id, now, onClose }) {
  const { state: s } = useAuth();
  const d = s.deliveries.find((x) => x.id === id);
  const [status, setStatus] = useState(() => DELIVERY_STATUSES[Math.min(DELIVERY_STATUSES.length - 1, deliveryIndex(d?.status || 'scheduled') + 1)].key);
  const [note, setNote] = useState('');
  const [location, setLocation] = useState('');
  const [photo, setPhoto] = useState(null);
  const [receivedBy, setReceivedBy] = useState('');
  if (!d) return null;
  const options = DELIVERY_STATUSES.filter((x, i) => i >= deliveryIndex(d.status));
  const b = s.beneficiaries.find((x) => x.id === d.beneficiaryId);
  

  const update = async () => {
    const proof = status === 'delivered' && photo ? { name: 'Delivery photo', caption: 'Photo taken at handover', url: photo, digest: sha256(photo), receivedBy } : undefined;
    const ok = await attempt(() => addDeliveryEvent(d.id, { status, note: note.trim(), location: location.trim(), proof, receivedBy: receivedBy.trim() }), 'Update posted. Donors see it now.');
    if (ok) { setNote(''); setLocation(''); setPhoto(null); const next = DELIVERY_STATUSES[Math.min(DELIVERY_STATUSES.length - 1, DELIVERY_STATUSES.findIndex((x) => x.key === status) + 1)].key; setStatus(next); }
  };

  return (
    <Modal open onClose={onClose} title={`${d.code}, ${b?.name || ''}`} wide>
      <div className="col gap-l">
        <div className="row-wrap between"><div className="row-wrap gap-xs"><StatusTag status={d.status} /><span className="tag">{d.partner}</span>{d.cost > 0 && <span className="tag">{inr(d.cost)}</span>}</div><Link to={`/track/${d.code}`} className="link small" onClick={onClose}>Open public tracking page</Link></div>
        <p className="small">{d.items.join(', ')}. Expected {fmtDate(d.eta)}.</p>
        <div className="panel tight"><DeliveryTracker delivery={d} /></div>
        {d.status !== 'delivered' && (
          <div className="panel tight">
            <h3 className="h4">Post an update</h3>
            <div className="form-grid two mt-m">
              <Field label="New status"><select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>{options.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}</select></Field>
              <Field label="Location (optional)"><input className="input" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Partner hub, Tiruchirappalli" /></Field>
              <Field className="span-2" label="Note (optional)"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Rider is 15 minutes away" /></Field>
              {status === 'delivered' && <>
                <Field label="Received by"><input className="input" value={receivedBy} onChange={(e) => setReceivedBy(e.target.value)} placeholder="Mother, Grandmother, ..." /></Field>
                <div><ImagePicker label="Delivery photo (with consent)" value={photo} onChange={setPhoto} seed="pod" /></div>
              </>}
            </div>
            <button type="button" className="btn btn-md mt-m" onClick={update}>{status === 'delivered' ? 'Confirm delivery and record on ledger' : 'Post update'}</button>
          </div>
        )}
        <div><h3 className="h4">Log</h3><div className="mt-s"><DeliveryLog delivery={d} now={now} /></div></div>
      </div>
    </Modal>
  );
}
