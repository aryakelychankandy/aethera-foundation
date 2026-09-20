import { useEffect } from 'react';
import { Navigate, NavLink, Outlet, useLocation } from 'react-router-dom';
import Nav from './Nav.jsx';
import Footer from './Footer.jsx';
import { Toaster } from './ui.jsx';
import { useAuth } from '../store/hooks.js';

export function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export function PublicLayout() {
  return (
    <div className="page">
      <ScrollTop />
      <Nav />
      <main><Outlet /></main>
      <Footer />
      <Toaster />
    </div>
  );
}

/** Sends signed-out visitors to sign in and remembers where they were going. */
export function RequireAuth({ children, admin = false }) {
  const { user, isAdmin } = useAuth();
  const loc = useLocation();
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (admin && !isAdmin) {
    return (
      <div className="wrap section narrow">
        <h1 className="title">Foundation <em>staff only.</em></h1>
        <p className="lead mt-m">This area is for the foundation team. Sign in with a foundation account to continue.</p>
      </div>
    );
  }
  return children;
}

const SECTIONS = [
  ['/admin', 'Overview', true], ['/admin/donations', 'Donations'], ['/admin/beneficiaries', 'Beneficiaries'], ['/admin/causes', 'Causes'],
  ['/admin/utilization', 'Fund use'], ['/admin/approvals', 'Approvals'], ['/admin/milestones', 'Milestones'], ['/admin/deliveries', 'Deliveries'],
  ['/admin/donors', 'Donors'], ['/admin/ledger', 'Ledger'],
];

export function AdminLayout() {
  const { state } = useAuth();
  const pending = state.utilizations.filter((u) => u.status === 'pending').length;
  return (
    <div className="page">
      <ScrollTop />
      <Nav console />
      <div className="subnav">
        <div className="seg" role="navigation" aria-label="Console sections">
          {SECTIONS.map(([to, label, end]) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => (isActive ? 'on' : undefined)}>
              {label}{to === '/admin/approvals' && pending > 0 ? ` (${pending})` : ''}
            </NavLink>
          ))}
        </div>
      </div>
      <main><Outlet /></main>
      <Footer />
      <Toaster />
    </div>
  );
}
