import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AdminHead from '../../components/AdminHead.jsx';
import { Empty, Field, Modal, usePageTitle, IconPlus } from '../../components/ui.jsx';
import { ProofPicker, Timeline } from '../../components/domain.jsx';
import { useAuth } from '../../store/hooks.js';
import { completeMilestone, deleteMilestone, generateBirthdays, saveMilestone, setFoundationFlags } from '../../store/store.js';
import { milestonesFor, upcomingMilestones } from '../../store/selectors.js';
import { attempt, toast } from '../../store/toast.js';
import { MILESTONE_TYPES } from '../../config/app.js';
import { fmtDate, relDay, toInputDate, fromInputDate } from '../../lib/format.js';

export default function AdminMilestones() {
  usePageTitle('Milestones');
  const { state: s } = useAuth();
  const [params, setParams] = useSearchParams();
  const benId = params.get('b') || s.beneficiaries[0]?.id;
  const b = s.beneficiaries.find((x) => x.id === benId);
  const [form, setForm] = useState(null);
  const [completing, setCompleting] = useState(null);
  const miles = benId ? milestonesFor(s, benId) : [];
  const soon = upcomingMilestones(s, 60);

  if (!b) return <div className="wrap"><AdminHead title={<>Milestones, <em>one timeline each.</em></>} /><Empty title="No beneficiaries yet">Add a beneficiary first, then plan their milestones here.</Empty></div>;

  const backfill = () => attempt(() => { const n = generateBirthdays(benId); toast(n ? `${n} birthday milestones added` : 'All birthdays are already scheduled'); });

  const actions = (m, done) => (
    <div className="col gap-s">
      {!done && (m.type === 'occasion' || m.type === 'graduation') && (
        <div className="row-wrap gap-xs">
          {[['invited', 'Invitation sent'], ['honoured', 'Foundation honoured'], ['attended', 'Foundation attended']].map(([k, l]) => (
            <label key={k} className="check" style={{ marginRight: '1rem' }}><input type="checkbox" checked={Boolean(m.foundation?.[k])} onChange={(e) => attempt(() => setFoundationFlags(m.id, { [k]: e.target.checked }))} /><span>{l}</span></label>
          ))}
        </div>
      )}
      <div className="row-wrap gap-xs">
        {!done && <button type="button" className="btn btn-sm" onClick={() => setCompleting(m)}>Mark completed</button>}
        {!done && !m.deliveryId && (m.foundation?.kit || m.type === 'birthday') && <Link className="btn btn-outline btn-sm" to={`/admin/deliveries?milestone=${m.id}`}>Plan delivery</Link>}
        <button type="button" className="btn btn-outline btn-sm" onClick={() => setForm(m)}>Edit</button>
        {!done && <button type="button" className="btn btn-danger btn-sm" onClick={() => { if (window.confirm('Delete this milestone?')) attempt(() => deleteMilestone(m.id), 'Milestone deleted'); }}>Delete</button>}
      </div>
    </div>
  );

  return (
    <div className="wrap">
      <AdminHead
        title={<>Milestones, <em>one timeline each.</em></>}
        lead="Birthdays until 18, school results, graduations and moments the foundation should attend. Occasions the foundation has not yet been told about are flagged so nothing is missed."
        actions={<><button type="button" className="btn btn-md" onClick={() => setForm({})}><span className="row gap-xs"><IconPlus size={14} />Add milestone</span></button>{b.programme && <button type="button" className="btn btn-outline btn-md" onClick={backfill}>Add missing birthdays</button>}</>}
      />

      <section>
        <h2 className="h3">Coming up in 60 days</h2>
        {soon.length === 0 ? <p className="small muted mt-s">Nothing scheduled in the next two months.</p> : (
          <div className="grid g3 mt-m">
            {soon.slice(0, 6).map((m) => {
              const bn = s.beneficiaries.find((x) => x.id === m.beneficiaryId);
              return (
                <button key={m.id} type="button" className="tile link-card" style={{ textAlign: 'left' }} onClick={() => setParams({ b: m.beneficiaryId })}>
                  <div className="strong small">{bn?.name}, {m.title}</div>
                  <div className="tiny muted mt-xs">{fmtDate(m.date)}, {relDay(m.date)}</div>
                  <div className="tiny mt-xs" style={{ color: m.deliveryId || (m.type !== 'birthday' && m.foundation?.invited) ? 'var(--ok)' : 'var(--warn)' }}>
                    {m.type === 'birthday' ? (m.deliveryId ? 'Delivery planned' : 'No delivery planned') : m.foundation?.invited ? 'Foundation invited' : 'Foundation not yet invited'}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <section className="mt-xl">
        <div className="row-wrap between" style={{ alignItems: 'flex-end' }}>
          <h2 className="h2">Timeline for <em>{b.name}</em></h2>
          <Field label="Beneficiary"><select className="select" style={{ minWidth: '14rem' }} value={benId} onChange={(e) => setParams({ b: e.target.value })}>{s.beneficiaries.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
        </div>
        <div className="mt-l"><Timeline milestones={miles} limitUpcoming={4} renderActions={actions} /></div>
      </section>

      {form && <MilestoneForm initial={form} benId={benId} onClose={() => setForm(null)} />}
      {completing && <CompleteForm m={completing} onClose={() => setCompleting(null)} />}
    </div>
  );
}

function MilestoneForm({ initial, benId, onClose }) {
  const isNew = !initial.id;
  const [f, setF] = useState({ type: initial.type || 'occasion', title: initial.title || '', date: initial.date || new Date().toISOString(), description: initial.description || '', kit: Boolean(initial.foundation?.kit) });
  const [err, setErr] = useState({});
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const save = async () => {
    const er = {};
    if (f.title.trim().length < 3) er.title = 'Give the milestone a title.';
    if (!f.date) er.date = 'Choose a date.';
    setErr(er);
    if (Object.keys(er).length) return;
    const data = isNew
      ? { beneficiaryId: benId, type: f.type, title: f.title.trim(), date: f.date, description: f.description.trim(), foundation: { kit: f.kit, invited: false, honoured: false, attended: false } }
      : { id: initial.id, type: f.type, title: f.title.trim(), date: f.date, description: f.description.trim(), foundation: { ...initial.foundation, kit: f.kit } };
    if (await attempt(() => saveMilestone(data), isNew ? 'Milestone added' : 'Milestone saved')) onClose();
  };
  return (
    <Modal open onClose={onClose} title={isNew ? 'Add milestone' : 'Edit milestone'} footer={<><button type="button" className="btn btn-outline btn-md" onClick={onClose}>Cancel</button><button type="button" className="btn btn-md" onClick={save}>{isNew ? 'Add milestone' : 'Save changes'}</button></>}>
      <div className="form-grid two">
        <Field label="Type"><select className="select" value={f.type} onChange={set('type')}>{Object.entries(MILESTONE_TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        <Field label="Date" error={err.date}><input className="input" type="date" value={toInputDate(f.date)} onChange={(e) => setF((x) => ({ ...x, date: fromInputDate(e.target.value) }))} /></Field>
        <Field className="span-2" label="Title" error={err.title}><input className={`input ${err.title ? 'invalid' : ''}`} value={f.title} onChange={set('title')} placeholder="School annual day" /></Field>
        <Field className="span-2" label="Description"><textarea className="textarea" value={f.description} onChange={set('description')} /></Field>
        <label className="check span-2"><input type="checkbox" checked={f.kit} onChange={set('kit')} /><span><strong>The foundation sends a kit or gift</strong> for this milestone.</span></label>
      </div>
    </Modal>
  );
}

function CompleteForm({ m, onClose }) {
  const [notes, setNotes] = useState('');
  const [media, setMedia] = useState([]);
  return (
    <Modal open onClose={onClose} title={`Complete: ${m.title}`} wide footer={<><button type="button" className="btn btn-outline btn-md" onClick={onClose}>Cancel</button><button type="button" className="btn btn-md" onClick={async () => { if (await attempt(() => completeMilestone(m.id, { notes: notes.trim(), media }), 'Milestone completed and recorded on the ledger')) onClose(); }}>Mark completed</button></>}>
      <div className="col gap-m">
        <Field label="What happened" hint="Shown on the timeline that donors see."><textarea className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        <ProofPicker label="Photos and documents (with consent)" value={media} onChange={setMedia} />
      </div>
    </Modal>
  );
}
