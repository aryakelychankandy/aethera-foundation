import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { BRAND } from '../config/app.js';
import { useAuth } from '../store/hooks.js';
import { logout } from '../store/store.js';

const LINKS = [
  ['/', 'Home', true],
  ['/causes', 'Causes'],
  ['/beneficiaries', 'Beneficiaries'],
  ['/transparency', 'Transparency'],
  ['/verify', 'Verify'],
];

/**
 * The landing page's navigation bar, unchanged in structure and styling
 * (.nav > .logo, ul.menu, .btn.btn-nav). Small additions: a Menu toggle below
 * 768px (the original hides the links there) and a quiet sign-out link.
 */
export default function Nav({ console: isConsole = false }) {
  const { user, isAdmin } = useAuth();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  const navigate = useNavigate();
  useEffect(() => setOpen(false), [loc.pathname]);

  const cta = user ? (isAdmin ? ['/admin', 'Console'] : ['/dashboard', 'My Journey']) : ['/signup', 'Begin Journey'];
  const out = () => { logout(); navigate('/'); };

  return (
    <nav className="nav">
      <Link to="/" className="logo">{BRAND.name}<sup>{BRAND.mark}</sup>{isConsole && <span className="nav-tag">Console</span>}</Link>

      <ul className="menu">
        {LINKS.map(([to, label, end]) => (
          <li key={to}><NavLink to={to} end={end} className={({ isActive }) => (isActive ? 'active' : undefined)}>{label}</NavLink></li>
        ))}
      </ul>

      <div className="nav-right">
        {user ? <button type="button" className="signout" onClick={out}>Sign out</button> : <Link to="/login" className="signout">Sign in</Link>}
        <Link to={cta[0]} className="btn btn-nav">{cta[1]}</Link>
        <button type="button" className="menu-toggle" aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen((o) => !o)}>{open ? 'Close' : 'Menu'}</button>
      </div>

      {open && (
        <div className="mobile-menu" id="mobile-menu">
          {LINKS.map(([to, label, end]) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => (isActive ? 'active' : undefined)}>{label}</NavLink>
          ))}
          <NavLink to={cta[0]}>{cta[1]}</NavLink>
          {user ? <button type="button" onClick={out}>Sign out</button> : <NavLink to="/login">Sign in</NavLink>}
        </div>
      )}
    </nav>
  );
}
