import { Link } from 'react-router-dom';
import { BRAND, DEMO_MODE, PAYMENT_PROVIDER } from '../config/app.js';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="footer-grid">
          <div>
            <div className="logo" style={{ color: '#000' }}>{BRAND.name}<sup>{BRAND.mark}</sup></div>
            <p className="mt-s" style={{ maxWidth: '22rem' }}>{BRAND.tagline} Each rupee is followed from your gift to the cake, the book and the graduation day, and fingerprinted on a tamper-proof ledger.</p>
          </div>
          <div>
            <h5>Give</h5>
            <ul>
              <li><Link to="/causes">Causes</Link></li>
              <li><Link to="/beneficiaries">Beneficiaries</Link></li>
              <li><Link to="/donate">Donate now</Link></li>
            </ul>
          </div>
          <div>
            <h5>Trust</h5>
            <ul>
              <li><Link to="/transparency">Transparency</Link></li>
              <li><Link to="/verify">Verify a certificate</Link></li>
              <li><Link to="/dashboard">Your dashboard</Link></li>
            </ul>
          </div>
          <div>
            <h5>Foundation</h5>
            <ul>
              <li><Link to="/admin">Foundation console</Link></li>
              <li><Link to="/login">Sign in</Link></li>
            </ul>
          </div>
        </div>
        <div className="row-wrap between mt-l small">
          <span>{BRAND.foundation}. Payments by {PAYMENT_PROVIDER}. Only fingerprints, never personal details, go on the ledger.</span>
          {DEMO_MODE && <span className="demo-badge"><span className="dot ink" />Demo mode: payments and ledger anchoring are simulated</span>}
        </div>
      </div>
    </footer>
  );
}
