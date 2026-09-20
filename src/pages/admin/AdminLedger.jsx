import { useState } from 'react';
import AdminHead from '../../components/AdminHead.jsx';
import { Empty, IconCheck, IconClose, Modal, StatusTag, usePageTitle } from '../../components/ui.jsx';
import { LedgerPanel } from '../../components/domain.jsx';
import { useAuth } from '../../store/hooks.js';
import { ledgerRecords, overall } from '../../store/selectors.js';
import { verifyRecord } from '../../services/ledger.js';
import { fmtDateTime } from '../../lib/format.js';

const TYPES = [['all', 'All'], ['donation', 'Donations'], ['utilization', 'Fund use'], ['delivery', 'Deliveries'], ['milestone', 'Milestones']];

export default function AdminLedger() {
  usePageTitle('Ledger');
  const { state: s } = useAuth();
  const [type, setType] = useState('all');
  const [open, setOpen] = useState(null);
  const [report, setReport] = useState(null);
  const all = ledgerRecords(s);
  const rows = all.filter((r) => type === 'all' || r.type === type);
  const o = overall(s);

  const runAll = () => {
    const bad = all.filter((r) => !verifyRecord(r.type, r.record).ok);
    setReport({ total: all.length, bad });
  };
  const current = open ? all.find((r) => r.type === open.type && r.id === open.id) : null;

  return (
    <div className="wrap">
      <AdminHead
        title={<>The ledger, <em>fingerprint by fingerprint.</em></>}
        lead="Only hashes and pointers are recorded: IDs, amounts, a pseudonymous donor reference and document digests. Names, contact details and files stay in private storage."
        actions={<button type="button" className="btn btn-md" onClick={runAll}>Verify every record</button>}
      />
      {report && (
        <div className="notice" style={{ marginBottom: '1.25rem' }}>
          {report.bad.length === 0
            ? <span className="row gap-s"><IconCheck size={16} /><span><b>All {report.total} records match their ledger fingerprints.</b> {o.ledgerAnchored} are anchored on Polygon.</span></span>
            : <span className="row gap-s"><IconClose size={16} /><span><b>{report.bad.length} of {report.total} records differ from their fingerprints:</b> {report.bad.map((b) => b.label).join(', ')}</span></span>}
        </div>
      )}
      <div className="row-wrap gap-xs" style={{ marginBottom: '1.25rem' }}>
        {TYPES.map(([k, l]) => <button key={k} type="button" className={`chip ${type === k ? 'on' : ''}`} onClick={() => setType(k)}>{l}</button>)}
      </div>
      {rows.length === 0 ? <Empty title="No records">Records appear as payments are received and entries are approved.</Empty> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>When</th><th>Type</th><th>Record</th><th>Fingerprint</th><th>Status</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.type + r.id} className="click" onClick={() => setOpen({ type: r.type, id: r.id })}>
                  <td>{fmtDateTime(r.at)}</td><td style={{ textTransform: 'capitalize' }}>{r.type}</td><td className="strong">{r.label}</td>
                  <td className="hash tiny">{r.record.ledger.hash.slice(0, 20)}…</td><td><StatusTag status={r.record.ledger.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={Boolean(current)} onClose={() => setOpen(null)} title={current?.label || ''} wide>
        {current && <LedgerPanel type={current.type} record={current.record} />}
      </Modal>
    </div>
  );
}
