import { useState } from 'react';
import AdminHead from '../../components/AdminHead.jsx';
import { Field, Modal, StatusTag, Empty, usePageTitle, IconPlus } from '../../components/ui.jsx';
import { ImagePicker } from '../../components/domain.jsx';
import { useAuth } from '../../store/hooks.js';
import { generateBirthdays, saveBeneficiary } from '../../store/store.js';
import { totalsFor } from '../../store/selectors.js';
import { attempt, toast } from '../../store/toast.js';
import { ageFrom, inr, toInputDate, fromInputDate } from '../../lib/format.js';

const FOCUS = ['Education', 'Health', 'Sports', 'Early years', 'Nutrition', 'Other'];
const BLANK = { name: '', city: '', state: 'Tamil Nadu', focus: 'Education', dob: '', tagline: '', story: '', needs: [], targetAmount: 100000, guardian: '', programme: true, consent: false, status: 'draft', photo: null };

export default function AdminBeneficiaries() {
  usePageTitle('Beneficiaries');
  const { state: s } = useAuth();
  const [edit, setEdit] = useState(null);

  return (
    <div className="wrap">
      <AdminHead
        title={<>Beneficiaries, <em>with consent.</em></>}
        lead="Profiles are public only when published, and only after guardian consent is recorded. Names should be a first name and initial."
        actions={<button type="button" className="btn btn-md" onClick={() => setEdit({ ...BLANK })}><span className="row gap-xs"><IconPlus size={14} />Add beneficiary</span></button>}
      />
      {s.beneficiaries.length === 0 ? <Empty title="No beneficiaries yet">Add the first profile to start receiving gifts for a child.</Empty> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Name</th><th>Focus</th><th>Age</th><th>City</th><th className="num">Received</th><th>Programme</th><th>Status</th></tr></thead>
            <tbody>
              {s.beneficiaries.map((b) => (
                <tr key={b.id} className="click" onClick={() => setEdit({ ...b, needs: [...(b.needs || [])] })}>
                  <td className="strong">{b.name}</td><td>{b.focus}</td><td>{b.dob ? ageFrom(b.dob) : ''}</td><td>{b.city}</td>
                  <td className="num">{inr(totalsFor(s, 'person', b.id).collected)}</td>
                  <td>{b.programme ? 'Birthdays to 18' : 'No'}</td><td><StatusTag status={b.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {edit && <BeneficiaryForm initial={edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

function BeneficiaryForm({ initial, onClose }) {
  const [f, setF] = useState({ ...initial, needsText: (initial.needs || []).join(', ') });
  const [err, setErr] = useState({});
  const isNew = !initial.id;
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const save = async () => {
    const er = {};
    if (f.name.trim().length < 2) er.name = 'Enter a first name and initial, like “Aarav K.”';
    if (!f.city.trim()) er.city = 'Enter a city.';
    if (!f.dob) er.dob = 'Enter the date of birth.';
    if (!f.tagline.trim()) er.tagline = 'Write one line that introduces the child.';
    if (f.story.trim().length < 40) er.story = 'Write a short story (a few sentences).';
    if (!(Number(f.targetAmount) > 0)) er.targetAmount = 'Enter a funding goal.';
    setErr(er);
    if (Object.keys(er).length) return;
    const { needsText, ...rest } = f;
    const data = { ...rest, needs: needsText.split(',').map((x) => x.trim()).filter(Boolean), targetAmount: Number(f.targetAmount) };
    const ok = await attempt(() => { saveBeneficiary(data); }, isNew ? 'Beneficiary added' : 'Beneficiary saved');
    if (ok) onClose();
  };

  const backfill = () => attempt(() => { const n = generateBirthdays(f.id); toast(n ? `${n} birthday milestones added` : 'All birthdays are already scheduled'); });

  return (
    <Modal open onClose={onClose} title={isNew ? 'Add beneficiary' : f.name} wide footer={<><button type="button" className="btn btn-outline btn-md" onClick={onClose}>Cancel</button><button type="button" className="btn btn-md" onClick={save}>{isNew ? 'Add beneficiary' : 'Save changes'}</button></>}>
      <div className="form-grid two">
        <Field label="Public name" error={err.name} hint="First name and initial only."><input className={`input ${err.name ? 'invalid' : ''}`} value={f.name} onChange={set('name')} /></Field>
        <Field label="Date of birth" error={err.dob}><input className={`input ${err.dob ? 'invalid' : ''}`} type="date" value={toInputDate(f.dob)} onChange={(e) => setF((x) => ({ ...x, dob: fromInputDate(e.target.value) }))} /></Field>
        <Field label="City" error={err.city}><input className={`input ${err.city ? 'invalid' : ''}`} value={f.city} onChange={set('city')} /></Field>
        <Field label="State"><input className="input" value={f.state} onChange={set('state')} /></Field>
        <Field label="Main focus"><select className="select" value={f.focus} onChange={set('focus')}>{FOCUS.map((x) => <option key={x}>{x}</option>)}</select></Field>
        <Field label="Funding goal (₹)" error={err.targetAmount}><input className="input" inputMode="numeric" value={f.targetAmount} onChange={set('targetAmount')} /></Field>
        <Field className="span-2" label="One-line introduction" error={err.tagline}><input className={`input ${err.tagline ? 'invalid' : ''}`} value={f.tagline} onChange={set('tagline')} /></Field>
        <Field className="span-2" label="Story" error={err.story} hint="Separate paragraphs with a blank line. Never include an address or school records."><textarea className={`textarea ${err.story ? 'invalid' : ''}`} style={{ minHeight: '10rem' }} value={f.story} onChange={set('story')} /></Field>
        <Field className="span-2" label="Needs, comma separated"><input className="input" value={f.needsText} onChange={set('needsText')} /></Field>
        <Field label="Guardian (private)"><input className="input" value={f.guardian} onChange={set('guardian')} /></Field>
        <Field label="Status"><select className="select" value={f.status} onChange={set('status')}><option value="draft">Draft, not public</option><option value="published">Published</option><option value="archived">Archived</option></select></Field>
        <div className="span-2"><ImagePicker label="Photo (optional, shown only with consent)" value={f.photo} onChange={(v) => setF((x) => ({ ...x, photo: v }))} seed={f.id || 'new'} /></div>
        <label className="check span-2"><input type="checkbox" checked={f.consent} onChange={set('consent')} /><span><strong>Guardian consent recorded.</strong> Required before publishing. The guardian has agreed to the profile, the photo and the milestones being shown.</span></label>
        <label className="check span-2"><input type="checkbox" checked={f.programme} onChange={set('programme')} /><span><strong>Birthday programme.</strong> Schedule a birthday kit for every birthday until age 18.{isNew ? ' Milestones are created when you add the profile.' : ''}</span></label>
        {!isNew && f.programme && <div className="span-2"><button type="button" className="btn btn-outline btn-sm" onClick={backfill}>Add any missing birthdays</button></div>}
      </div>
    </Modal>
  );
}
