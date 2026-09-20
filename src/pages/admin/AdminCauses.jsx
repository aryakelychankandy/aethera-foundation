import { useState } from 'react';
import AdminHead from '../../components/AdminHead.jsx';
import { Field, Modal, StatusTag, Empty, usePageTitle, IconPlus } from '../../components/ui.jsx';
import { ImagePicker } from '../../components/domain.jsx';
import { useAuth } from '../../store/hooks.js';
import { saveCause } from '../../store/store.js';
import { totalsFor } from '../../store/selectors.js';
import { attempt } from '../../store/toast.js';
import { inr } from '../../lib/format.js';

const CATS = ['Education', 'Nutrition', 'Health', 'Water and sanitation', 'Celebration', 'Sports', 'Other'];
const BLANK = { title: '', category: 'Education', location: '', summary: '', description: '', targetAmount: 500000, impactUnit: { label: '', cost: 0 }, status: 'draft', image: null };

export default function AdminCauses() {
  usePageTitle('Causes');
  const { state: s } = useAuth();
  const [edit, setEdit] = useState(null);
  return (
    <div className="wrap">
      <AdminHead
        title={<>Causes, <em>pooled funds.</em></>}
        lead="A cause is a fund with one purpose. Everything spent from it is shown publicly with proof."
        actions={<button type="button" className="btn btn-md" onClick={() => setEdit({ ...BLANK, impactUnit: { ...BLANK.impactUnit } })}><span className="row gap-xs"><IconPlus size={14} />Add cause</span></button>}
      />
      {s.causes.length === 0 ? <Empty title="No causes yet">Add a cause so donors can give to something other than an individual child.</Empty> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Cause</th><th>Category</th><th className="num">Goal</th><th className="num">Received</th><th className="num">Used</th><th>Status</th></tr></thead>
            <tbody>
              {s.causes.map((c) => {
                const t = totalsFor(s, 'cause', c.id);
                return (
                  <tr key={c.id} className="click" onClick={() => setEdit({ ...c, impactUnit: { ...(c.impactUnit || { label: '', cost: 0 }) } })}>
                    <td className="strong">{c.title}</td><td>{c.category}</td><td className="num">{inr(c.targetAmount)}</td><td className="num">{inr(t.collected)}</td><td className="num">{inr(t.utilized)}</td><td><StatusTag status={c.status} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {edit && <CauseForm initial={edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

function CauseForm({ initial, onClose }) {
  const [f, setF] = useState(initial);
  const [err, setErr] = useState({});
  const isNew = !initial.id;
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const save = async () => {
    const er = {};
    if (f.title.trim().length < 3) er.title = 'Enter a title.';
    if (f.summary.trim().length < 10) er.summary = 'Write a one-sentence summary.';
    if (f.description.trim().length < 40) er.description = 'Describe the cause in a few sentences.';
    if (!(Number(f.targetAmount) > 0)) er.targetAmount = 'Enter a funding goal.';
    setErr(er);
    if (Object.keys(er).length) return;
    const unit = f.impactUnit?.label?.trim() && Number(f.impactUnit.cost) > 0 ? { label: f.impactUnit.label.trim(), cost: Number(f.impactUnit.cost) } : null;
    const ok = await attempt(() => saveCause({ ...f, targetAmount: Number(f.targetAmount), impactUnit: unit }), isNew ? 'Cause added' : 'Cause saved');
    if (ok) onClose();
  };
  return (
    <Modal open onClose={onClose} title={isNew ? 'Add cause' : f.title} wide footer={<><button type="button" className="btn btn-outline btn-md" onClick={onClose}>Cancel</button><button type="button" className="btn btn-md" onClick={save}>{isNew ? 'Add cause' : 'Save changes'}</button></>}>
      <div className="form-grid two">
        <Field className="span-2" label="Title" error={err.title}><input className={`input ${err.title ? 'invalid' : ''}`} value={f.title} onChange={set('title')} /></Field>
        <Field label="Category"><select className="select" value={f.category} onChange={set('category')}>{CATS.map((x) => <option key={x}>{x}</option>)}</select></Field>
        <Field label="Where"><input className="input" value={f.location} onChange={set('location')} /></Field>
        <Field className="span-2" label="Summary" error={err.summary}><input className={`input ${err.summary ? 'invalid' : ''}`} value={f.summary} onChange={set('summary')} /></Field>
        <Field className="span-2" label="Description" error={err.description} hint="Separate paragraphs with a blank line."><textarea className={`textarea ${err.description ? 'invalid' : ''}`} style={{ minHeight: '9rem' }} value={f.description} onChange={set('description')} /></Field>
        <Field label="Funding goal (₹)" error={err.targetAmount}><input className="input" inputMode="numeric" value={f.targetAmount} onChange={set('targetAmount')} /></Field>
        <Field label="Status"><select className="select" value={f.status} onChange={set('status')}><option value="draft">Draft, not public</option><option value="published">Published</option><option value="archived">Archived</option></select></Field>
        <Field label="What one unit buys (optional)" hint="For example, “classroom kit”."><input className="input" value={f.impactUnit?.label || ''} onChange={(e) => setF((x) => ({ ...x, impactUnit: { ...x.impactUnit, label: e.target.value } }))} /></Field>
        <Field label="Cost of one unit (₹)"><input className="input" inputMode="numeric" value={f.impactUnit?.cost || ''} onChange={(e) => setF((x) => ({ ...x, impactUnit: { ...x.impactUnit, cost: e.target.value } }))} /></Field>
        <div className="span-2"><ImagePicker label="Cover image (optional)" value={f.image} onChange={(v) => setF((x) => ({ ...x, image: v }))} seed={f.id || 'new'} /></div>
      </div>
    </Modal>
  );
}
