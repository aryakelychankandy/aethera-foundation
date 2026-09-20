import { useState } from 'react';
import AdminHead from '../../components/AdminHead.jsx';
import { Empty, Field, Modal, StatusTag, usePageTitle } from '../../components/ui.jsx';
import { ProofGallery } from '../../components/domain.jsx';
import { useAuth } from '../../store/hooks.js';
import { approveUtilization, rejectUtilization } from '../../store/store.js';
import { getTarget, targetName, totalsFor } from '../../store/selectors.js';
import { attempt } from '../../store/toast.js';
import { fmtDate, fmtDateTime, inr } from '../../lib/format.js';

export default function AdminApprovals() {
  usePageTitle('Approvals');
  const { user, state: s } = useAuth();
  const [reject, setReject] = useState(null);
  const [reason, setReason] = useState('');
  const pending = s.utilizations.filter((u) => u.status === 'pending').sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const decided = s.utilizations.filter((u) => u.status !== 'pending' && u.decidedAt).sort((a, b) => new Date(b.decidedAt) - new Date(a.decidedAt)).slice(0, 6);
  const name = (id) => s.users.find((x) => x.id === id)?.name || 'Unknown';

  return (
    <div className="wrap">
      <AdminHead
        title={<>Maker, <em>then checker.</em></>}
        lead="Money never moves on one person’s word. Each entry is logged by a maker and approved by a different checker. Approval writes it to the ledger."
      />

      {pending.length === 0 ? <Empty title="Nothing waiting">New entries logged by makers will appear here for a checker to review.</Empty> : (
        <div className="col gap-m">
          {pending.map((u) => {
            const t = totalsFor(s, u.targetType, u.targetId);
            const own = u.makerId === user.id;
            const canDecide = user.role === 'checker' && !own;
            return (
              <div key={u.id} className="panel">
                <div className="row between start" style={{ gap: '1rem' }}>
                  <div className="grow">
                    <div className="row-wrap gap-xs"><StatusTag status="pending" /><span className="tag">{u.category}</span></div>
                    <h2 className="h3 mt-s">{u.title}</h2>
                    <p className="small muted mt-xs">From {targetName(u.targetType, getTarget(s, u.targetType, u.targetId))}, logged by {name(u.makerId)} on {fmtDateTime(u.createdAt)}. Spend date {fmtDate(u.date)}.</p>
                  </div>
                  <div className="serif" style={{ fontSize: '2.5rem', lineHeight: 1 }}>{inr(u.amount)}</div>
                </div>
                {u.description && <p className="small mt-s">{u.description}</p>}
                <div className="mt-m"><ProofGallery proofs={u.proofs} /></div>
                <p className="tiny muted mt-m">Fund check: {inr(t.collected)} received, {inr(t.utilized)} used already, {inr(t.reserved)} reserved including this entry.</p>
                <div className="row-wrap mt-m">
                  <button type="button" className="btn btn-md" disabled={!canDecide} onClick={() => attempt(() => approveUtilization(u.id, user.id), 'Approved and recorded on the ledger')}>Approve</button>
                  <button type="button" className="btn btn-outline btn-md" disabled={!canDecide} onClick={() => { setReject(u); setReason(''); }}>Reject</button>
                  {!canDecide && <span className="small muted">{user.role !== 'checker' ? 'Only a checker can decide. Sign in as a checker.' : 'You logged this entry, so a different checker must decide.'}</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {decided.length > 0 && (
        <section className="mt-xl">
          <h2 className="h2">Recently <em>decided.</em></h2>
          <div className="table-wrap mt-m">
            <table className="table">
              <thead><tr><th>Decided</th><th>Entry</th><th className="num">Amount</th><th>Checker</th><th>Outcome</th></tr></thead>
              <tbody>{decided.map((u) => <tr key={u.id}><td>{fmtDate(u.decidedAt)}</td><td>{u.title}</td><td className="num">{inr(u.amount)}</td><td>{name(u.checkerId)}</td><td><StatusTag status={u.status} /></td></tr>)}</tbody>
            </table>
          </div>
        </section>
      )}

      <Modal open={Boolean(reject)} onClose={() => setReject(null)} title="Reject this entry" footer={<><button type="button" className="btn btn-outline btn-md" onClick={() => setReject(null)}>Cancel</button><button type="button" className="btn btn-danger btn-md" onClick={async () => { if (await attempt(() => rejectUtilization(reject.id, user.id, reason), 'Entry rejected')) setReject(null); }}>Reject entry</button></>}>
        <Field label="Reason" hint="The maker sees this, so say what needs fixing."><textarea className="textarea" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
      </Modal>
    </div>
  );
}
