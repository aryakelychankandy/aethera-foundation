import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Art, Bar, IconCheck, IconClose, IconDoc, IconImage, IconPlus, IconShield, Modal, Portrait, StatusTag } from './ui.jsx';
import { useStore } from '../store/hooks.js';
import { fmtDate, fmtDateTime, inr, relDay, relTime, ageFrom } from '../lib/format.js';
import { DELIVERY_STATUSES, MILESTONE_TYPES } from '../config/app.js';
import { deliveryIndex, targetPath } from '../store/selectors.js';
import { verifyRecord } from '../services/ledger.js';
import { fileToProof, readImage } from '../lib/files.js';
import { toast } from '../store/toast.js';

/* ---------- Donor title ---------- */
export function TitleBadge({ title, solid = true }) {
  if (!title) return null;
  return <span className={`tag ${solid ? 'solid' : ''}`}>{title.name}</span>;
}

/* ---------- Proofs ---------- */
function ProofTile({ proof, onClick }) {
  const isPhoto = proof.type === 'photo';
  return (
    <button type="button" className="proof" onClick={onClick} aria-label={`Open ${proof.name}`}>
      {isPhoto ? (
        proof.url ? <div className="art r-43"><img src={proof.url} alt="" loading="lazy" /></div> : <Art seed={proof.name} ratio="r-43" />
      ) : (
        <div className="doc-tile">{proof.url ? <IconDoc size={26} /> : <IconDoc size={26} />}</div>
      )}
      <div className="cap"><b>{proof.name}</b>{proof.caption || (isPhoto ? 'Photo' : 'Document')}</div>
    </button>
  );
}

export function ProofGallery({ proofs }) {
  const [open, setOpen] = useState(null);
  if (!proofs?.length) return null;
  return (
    <>
      <div className="proofs">{proofs.map((p) => <ProofTile key={p.id} proof={p} onClick={() => setOpen(p)} />)}</div>
      <Modal open={Boolean(open)} onClose={() => setOpen(null)} title={open?.name || ''} wide>
        {open && (
          <div className="lightbox">
            {open.type === 'photo' && (open.url ? <img src={open.url} alt={open.name} /> : <Art seed={open.name} ratio="r-169" round="round-md" alt={open.name} />)}
            {open.type === 'document' && (
              <div className="tile center" style={{ padding: '2.5rem 1rem' }}>
                <IconDoc size={32} />
                <p className="mt-s small muted">{open.url ? 'Stored privately. Download to read.' : 'The document itself stays in secure private storage. Its fingerprint is on the ledger.'}</p>
                {open.url && <a className="btn btn-md mt-m" href={open.url} download={`${open.name}.pdf`}>Download document</a>}
              </div>
            )}
            {open.caption && <p className="small">{open.caption}</p>}
            {open.digest && <p className="tiny muted hash">Fingerprint (SHA-256): {open.digest}</p>}
          </div>
        )}
      </Modal>
    </>
  );
}

/* ---------- Ledger ---------- */
export function LedgerPanel({ type, record, title = 'Ledger proof' }) {
  const [res, setRes] = useState(null);
  if (!record?.ledger) {
    return <div className="notice">Not on the ledger yet. Records are written when a payment is received, or when a checker approves a spend.</div>;
  }
  const l = record.ledger;
  return (
    <div className="ledger">
      <div className="row between">
        <div className="row gap-s"><IconShield size={18} /><strong className="strong">{title}</strong></div>
        <StatusTag status={l.status} />
      </div>
      <dl className="kv">
        <dt>Fingerprint (SHA-256)</dt><dd className="hash">{l.hash}</dd>
        <dt>Confidential ledger</dt><dd>{l.ledger.provider}, receipt {l.ledger.receipt}</dd>
        <dt>Public anchor</dt>
        <dd>{l.chain.txHash ? <span>{l.chain.network}, block {l.chain.block?.toLocaleString('en-IN')}<br /><span className="hash muted tiny">{l.chain.txHash}</span></span> : 'Waiting for the next Polygon anchor. This takes a few seconds in demo mode.'}</dd>
        <dt>Recorded</dt><dd>{fmtDateTime(l.ledger.recordedAt)}</dd>
      </dl>
      <div className="row-wrap">
        <button type="button" className="btn btn-outline btn-sm" onClick={() => setRes(verifyRecord(type, record))}>Verify now</button>
        {res && (res.ok
          ? <span className="tag ok"><IconCheck size={12} />Record matches its ledger fingerprint</span>
          : <span className="tag bad"><IconClose size={12} />Record differs from its ledger fingerprint</span>)}
      </div>
      <p className="tiny muted">Only this fingerprint is public. Names, contact details and documents stay in private storage.</p>
    </div>
  );
}

/* ---------- Delivery ---------- */
export function DeliveryTracker({ delivery }) {
  const cur = deliveryIndex(delivery.status);
  return (
    <ol className="steps" aria-label="Delivery progress">
      {DELIVERY_STATUSES.map((st, i) => {
        const done = i < cur || delivery.status === 'delivered';
        const isCur = i === cur && delivery.status !== 'delivered';
        return (
          <li key={st.key} className={`step ${done ? 'done' : ''} ${isCur ? 'cur' : ''}`} aria-current={isCur ? 'step' : undefined}>
            <span className="b">{done && <IconCheck size={12} />}</span>
            {st.label}
          </li>
        );
      })}
    </ol>
  );
}

export function DeliveryLog({ delivery, now }) {
  const events = delivery.events.slice().reverse();
  return (
    <div className="log">
      {events.map((e) => (
        <div key={e.id} className="log-item">
          <div className="muted small">{relTime(e.at, now)}<br /><span className="tiny">{fmtDateTime(e.at)}</span></div>
          <div>
            <div className="strong">{DELIVERY_STATUSES.find((x) => x.key === e.status)?.label}{e.location ? `, ${e.location}` : ''}</div>
            {e.note && <div className="muted small">{e.note}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}

export function DeliveryMini({ d }) {
  return (
    <Link to={`/track/${d.code}`} className="tile link-card">
      <div className="row between start">
        <div>
          <div className="strong small">{d.items.join(', ')}</div>
          <div className="tiny muted mt-xs">{d.code}, by {d.partner}</div>
        </div>
        <StatusTag status={d.status} />
      </div>
    </Link>
  );
}

/* ---------- Timeline ---------- */
const FLAG_LABEL = { kit: 'Birthday kit', invited: 'Foundation invited', honoured: 'Foundation honoured', attended: 'Foundation attended' };

export function Timeline({ milestones, limitUpcoming = 3, renderActions }) {
  const s = useStore();
  const [all, setAll] = useState(false);
  const upcoming = milestones.filter((m) => m.status !== 'completed');
  const firstOpen = upcoming[0]?.id;
  const hidden = !all && upcoming.length > limitUpcoming ? upcoming.slice(limitUpcoming) : [];
  const visible = milestones.filter((m) => !hidden.includes(m));
  return (
    <div>
      <div className="tl">
        {visible.map((m) => {
          const done = m.status === 'completed';
          const isNow = m.id === firstOpen;
          const dl = m.deliveryId ? s.deliveries.find((d) => d.id === m.deliveryId) : null;
          const flags = Object.entries(m.foundation || {}).filter(([, v]) => v).map(([k]) => FLAG_LABEL[k]);
          return (
            <div className="tl-item" key={m.id}>
              <span className={`tl-node ${done ? 'done' : isNow ? 'now' : 'later'}`}>{done && <IconCheck size={12} />}</span>
              <div className="tl-date">{fmtDate(m.date)}{done ? '' : `, ${relDay(m.date)}`}</div>
              <h3 className="tl-title">{m.title}</h3>
              <div className="tl-body">
                <div className="row-wrap gap-xs">
                  <span className="tag">{MILESTONE_TYPES[m.type]}</span>
                  {flags.map((f) => <span key={f} className="tag">{f}</span>)}
                  {!done && m.type !== 'birthday' && m.type !== 'intervention' && !m.foundation?.invited && <span className="tag warn">Foundation not yet invited</span>}
                </div>
                {m.description && <p className="muted small prose" style={{ maxWidth: '40rem' }}>{m.description}</p>}
                {m.notes && <p className="small" style={{ maxWidth: '40rem' }}>{m.notes}</p>}
                {m.media?.length > 0 && <ProofGallery proofs={m.media} />}
                {dl && <DeliveryMini d={dl} />}
                {renderActions && renderActions(m, done)}
              </div>
            </div>
          );
        })}
      </div>
      {hidden.length > 0 && <button type="button" className="btn btn-outline btn-sm mt-m" onClick={() => setAll(true)}>Show {hidden.length} more ahead</button>}
    </div>
  );
}

/* ---------- Target card (causes and beneficiaries) ---------- */
export function TargetCard({ type, item, totals, next }) {
  const isPerson = type === 'person';
  return (
    <Link to={targetPath(type, item.id)} className="target-card">
      <Portrait item={item} ratio="r-43" />
      <div className="body">
        <div className="row-wrap gap-xs">
          <span className="tag">{isPerson ? item.focus : item.category}</span>
          {isPerson && item.dob && <span className="tag">{ageFrom(item.dob)} years old</span>}
          <span className="tag">{isPerson ? item.city : item.location}</span>
        </div>
        <h3>{isPerson ? item.name : item.title}</h3>
        <p className="muted small clamp-2">{isPerson ? item.tagline : item.summary}</p>
        <div className="col gap-xs" style={{ marginTop: 'auto' }}>
          <Bar parts={[{ pct: totals.pct }]} />
          <div className="row between small"><span><b className="strong">{inr(totals.collected)}</b> of {inr(totals.target)}</span><span className="muted">{totals.donors} {totals.donors === 1 ? 'supporter' : 'supporters'}</span></div>
          {next && <div className="small muted mt-xs">Next: {next.title}, {relDay(next.date)}</div>}
        </div>
      </div>
    </Link>
  );
}

/* ---------- Upload pickers (console) ---------- */
export function ImagePicker({ value, onChange, label, seed = 'new', ratio = 'r-43' }) {
  const [busy, setBusy] = useState(false);
  const pick = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setBusy(true);
    try { onChange(await readImage(f, 800, 0.7)); } catch (err) { toast(err.message, 'bad'); }
    setBusy(false);
    e.target.value = '';
  };
  return (
    <div className="col gap-s">
      <span className="label">{label}</span>
      <div style={{ maxWidth: '14rem' }}><Art seed={seed} src={value} ratio={ratio} round="round-md" alt="" /></div>
      <div className="row-wrap">
        <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
          {busy ? 'Reading…' : value ? 'Replace photo' : 'Upload photo'}
          <input type="file" accept="image/*" onChange={pick} style={{ display: 'none' }} />
        </label>
        {value && <button type="button" className="btn btn-outline btn-sm" onClick={() => onChange(null)}>Remove</button>}
      </div>
    </div>
  );
}

export function ProofPicker({ value = [], onChange, label = 'Proofs (photos, invoices, PDFs)' }) {
  const [busy, setBusy] = useState(false);
  const add = async (e) => {
    const files = [...(e.target.files || [])];
    if (!files.length) return;
    setBusy(true);
    const added = [];
    for (const f of files) {
      try { added.push(await fileToProof(f)); } catch (err) { toast(`${f.name}: ${err.message}`, 'bad'); }
    }
    if (added.length) onChange([...value, ...added]);
    setBusy(false);
    e.target.value = '';
  };
  const patch = (id, p) => onChange(value.map((x) => (x.id === id ? { ...x, ...p } : x)));
  return (
    <div className="col gap-s">
      <span className="label">{label}</span>
      {value.map((p) => (
        <div key={p.id} className="tile row gap-s" style={{ padding: '0.6rem 0.75rem' }}>
          {p.type === 'photo' ? <IconImage /> : <IconDoc />}
          <input className="input" style={{ padding: '0.4rem 0.75rem' }} value={p.caption} placeholder={p.name} onChange={(e) => patch(p.id, { caption: e.target.value })} aria-label={`Caption for ${p.name}`} />
          <button type="button" className="icon-btn" onClick={() => onChange(value.filter((x) => x.id !== p.id))} aria-label={`Remove ${p.name}`}><IconClose size={14} /></button>
        </div>
      ))}
      <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer', alignSelf: 'flex-start' }}>
        <span className="row gap-xs"><IconPlus size={14} />{busy ? 'Reading…' : 'Add files'}</span>
        <input type="file" accept="image/*,application/pdf" multiple onChange={add} style={{ display: 'none' }} />
      </label>
      <span className="hint">Photos are resized; each file gets a SHA-256 fingerprint that is recorded on the ledger.</span>
    </div>
  );
}
