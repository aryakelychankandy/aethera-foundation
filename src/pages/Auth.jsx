import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Field, usePageTitle } from '../components/ui.jsx';
import { useAuth } from '../store/hooks.js';
import { login, signup } from '../store/store.js';
import { attempt } from '../store/toast.js';
import { DEMO_MODE } from '../config/app.js';

/** Only same-site paths are allowed as a post-login destination (blocks open redirects like //evil.com or /\evil.com). */
export function safeNext(n) {
  return typeof n === 'string' && /^\/(?![/\\])[^\\]*$/.test(n) ? n : null;
}

const DEMO_ACCOUNTS = [
  ['Donor', 'priya@example.com'],
  ['Foundation maker', 'maker@aethera.org'],
  ['Foundation checker', 'checker@aethera.org'],
];

export default function Auth({ mode }) {
  const isLogin = mode === 'login';
  usePageTitle(isLogin ? 'Sign in' : 'Create account');
  const { user, isAdmin } = useAuth();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const navigate = useNavigate();
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '' });
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  if (user && !busy) return <Navigate to={next || (isAdmin ? '/admin' : '/dashboard')} replace />;

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (!isLogin && f.name.trim().length < 2) er.name = 'Enter your full name.';
    if (!/^\S+@\S+\.\S+$/.test(f.email)) er.email = 'Enter a valid email address.';
    if (f.password.length < (isLogin ? 1 : 8)) er.password = isLogin ? 'Enter your password.' : 'Use at least 8 characters.';
    setErr(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    const ok = await attempt(async () => {
      if (isLogin) {
        const u = login(f.email, f.password);
        navigate(next || (u.role === 'donor' ? '/dashboard' : '/admin'), { replace: true });
      } else {
        signup(f);
        navigate(next || '/dashboard', { replace: true });
      }
    });
    if (!ok) setBusy(false);
  };

  return (
    <div className="wrap auth-wrap">
      <div className="auth-card">
        <h1 className="title animate-fade-rise" style={{ fontSize: 'clamp(2.75rem, 8vw, 4rem)' }}>{isLogin ? <>Welcome <em>back.</em></> : <>Begin your <em>journey.</em></>}</h1>
        <p className="lead mt-s animate-fade-rise-delay">{isLogin ? 'Sign in to see where your gifts have gone.' : 'Create an account to give, follow the children you support, and keep your certificates.'}</p>

        <form className="panel mt-l animate-fade-rise-delay-2" onSubmit={submit} noValidate>
          <div className="col gap-m">
            {!isLogin && <Field label="Full name" error={err.name}><input className={`input ${err.name ? 'invalid' : ''}`} autoComplete="name" value={f.name} onChange={set('name')} /></Field>}
            <Field label="Email" error={err.email}><input className={`input ${err.email ? 'invalid' : ''}`} type="email" autoComplete="email" value={f.email} onChange={set('email')} /></Field>
            {!isLogin && <Field label="Mobile number (optional)" hint="Only used for delivery and receipt updates you ask for."><input className="input" type="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} /></Field>}
            <Field label="Password" error={err.password} hint={isLogin ? undefined : 'At least 8 characters.'}><input className={`input ${err.password ? 'invalid' : ''}`} type="password" autoComplete={isLogin ? 'current-password' : 'new-password'} value={f.password} onChange={set('password')} /></Field>
            <button type="submit" className="btn btn-md" disabled={busy}>{busy ? 'Please wait…' : isLogin ? 'Sign in' : 'Create account'}</button>
          </div>
          <p className="small muted center mt-m">
            {isLogin ? <>New here? <Link className="link" to={`/signup${next ? `?next=${encodeURIComponent(next)}` : ''}`}>Create an account</Link></> : <>Already have an account? <Link className="link" to={`/login${next ? `?next=${encodeURIComponent(next)}` : ''}`}>Sign in</Link></>}
          </p>
        </form>

        {DEMO_MODE && isLogin && (
          <div className="notice mt-m">
            <b>Demo accounts.</b> All use the password <b>demo1234</b>. Tap one to fill it in.
            <div className="row-wrap gap-xs mt-s">
              {DEMO_ACCOUNTS.map(([label, email]) => (
                <button key={email} type="button" className="chip" onClick={() => { setF((x) => ({ ...x, email, password: 'demo1234' })); setErr({}); }}>{label}</button>
              ))}
            </div>
            <div className="mt-s tiny">Tip: keep the console open in one tab and a donor in another. Delivery updates appear live in both.</div>
          </div>
        )}
      </div>
    </div>
  );
}
