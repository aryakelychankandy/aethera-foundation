import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import NotFound from './NotFound.jsx';
import { usePageTitle } from '../components/ui.jsx';
import { useAuth } from '../store/hooks.js';
import { donorTitle, getTarget, ownsDonation, targetName } from '../store/selectors.js';
import { BRAND } from '../config/app.js';
import { fmtDate, inr } from '../lib/format.js';
import { toast } from '../store/toast.js';

export default function Certificate() {
  const { id } = useParams();
  const { user, state: s } = useAuth();
  const d = s.donations.find((x) => x.id === id);
  usePageTitle('Certificate');
  const [qr, setQr] = useState('');
  const url = d ? `${window.location.origin}/verify/${d.certificate.id}` : '';

  useEffect(() => {
    if (!url) return;
    QRCode.toDataURL(url, { margin: 1, width: 240, color: { dark: '#000000', light: '#ffffff' } }).then(setQr).catch(() => setQr(''));
  }, [url]);

  if (!d || !ownsDonation(user, d)) return <NotFound what="certificate" />;
  const t = getTarget(s, d.targetType, d.targetId);
  const title = d.donorId ? donorTitle(s, d.donorId).current : null;

  const copy = async () => {
    try { await navigator.clipboard.writeText(url); toast('Verification link copied'); } catch { toast('Copy failed. Select the link and copy it.', 'bad'); }
  };

  return (
    <div className="wrap section-tight">
      <div className="row-wrap between" style={{ marginBottom: '1.5rem' }}>
        <Link to={`/dashboard/donations/${d.id}`} className="link-quiet small">Back to this gift</Link>
        <div className="row-wrap">
          <button type="button" className="btn btn-outline btn-sm" onClick={copy}>Copy verification link</button>
          <button type="button" className="btn btn-sm" onClick={() => window.print()}>Download as PDF</button>
        </div>
      </div>

      <div className="print-area narrow" style={{ margin: '0 auto' }}>
        <div className="cert-sheet">
          <div className="cert">
            <div className="logo">{BRAND.name}<sup>{BRAND.mark}</sup></div>
            <div className="small muted">Certificate of giving</div>
            <p className="muted" style={{ marginTop: '0.75rem' }}>This certifies that</p>
            <div className="name">{d.donor.name}</div>
            {title && <div className="tag solid">{title.name}</div>}
            <p className="muted">has given</p>
            <div className="amount">{inr(d.amount)}</div>
            <p className="muted">to support</p>
            <div className="h3" style={{ maxWidth: '28rem' }}>{targetName(d.targetType, t)}</div>
            {d.dedication && <p className="muted" style={{ fontStyle: 'italic' }}>In honour or memory of {d.dedication}</p>}
            <p className="small muted" style={{ maxWidth: '30rem' }}>Every rupee of this gift is followed from receipt to use. Each spend is shown with proof, and this gift is fingerprinted on a tamper-proof ledger.</p>
            <div className="cert-foot">
              <div className="small">
                <dl className="kv" style={{ gridTemplateColumns: '7rem minmax(0,1fr)' }}>
                  <dt>Certificate</dt><dd>{d.certificate.id}</dd>
                  <dt>Date</dt><dd>{fmtDate(d.createdAt)}</dd>
                  <dt>Fingerprint</dt><dd className="hash tiny">{d.ledger?.hash}</dd>
                  <dt>Issued by</dt><dd>{BRAND.foundation}</dd>
                </dl>
              </div>
              <div className="center">
                {qr ? <img src={qr} alt="QR code to verify this certificate" width="112" height="112" style={{ margin: '0 auto' }} /> : <div style={{ width: 112, height: 112 }} />}
                <div className="tiny muted mt-xs">Scan to verify</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
