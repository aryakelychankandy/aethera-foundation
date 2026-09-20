import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import Nav from '../components/Nav.jsx';
import Footer from '../components/Footer.jsx';
import { CountUp, Toaster, usePageTitle, Bar, StatusTag } from '../components/ui.jsx';
import { TargetCard } from '../components/domain.jsx';
import { useStore } from '../store/hooks.js';
import { overall, totalsFor, nextMilestone, upcomingMilestones } from '../store/selectors.js';
import { inrCompact, relDay, ordinal } from '../lib/format.js';
import { BIRTHDAY_PROGRAMME } from '../config/app.js';

const VIDEO_SRC = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260328_083109_283f3553-e28f-428b-a723-d639c617eb2b.mp4';

/** Ported 1:1 from the uploaded HTML's inline script (fade in at start, fade out before end, manual loop). */
function HeroVideo() {
  const ref = useRef(null);
  useEffect(() => {
    const video = ref.current;
    if (!video) return undefined;
    const FADE = 0.5;          // seconds
    const RESTART_DELAY = 100; // ms
    let rafId = null;
    let restarting = false;
    let timer = null;

    video.style.opacity = '0';

    function tick() {
      if (!restarting) {
        const t = video.currentTime;
        const d = video.duration;
        if (isFinite(d) && d > 0) {
          const fadeIn = Math.min(t / FADE, 1);
          const fadeOut = Math.min(Math.max((d - t) / FADE, 0), 1);
          video.style.opacity = String(Math.max(0, Math.min(fadeIn, fadeOut)));
        }
      }
      rafId = requestAnimationFrame(tick);
    }

    function onEnded() {
      restarting = true;
      video.style.opacity = '0';
      timer = setTimeout(() => {
        video.currentTime = 0;
        const p = video.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
        restarting = false;
      }, RESTART_DELAY);
    }

    video.addEventListener('ended', onEnded);
    const p = video.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
    rafId = requestAnimationFrame(tick);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (timer) clearTimeout(timer);
      video.removeEventListener('ended', onEnded);
    };
  }, []);

  return (
    <div className="video-layer">
      <video ref={ref} id="bg-video" src={VIDEO_SRC} autoPlay muted playsInline preload="auto" />
    </div>
  );
}

const LOOP = [
  ['Give', 'Choose a child or a cause and pay with UPI, card, net banking or wallet.'],
  ['Follow the money', 'Every spend is logged with invoices and photos, and a second person approves it before it counts.'],
  ['See the impact', 'Your dashboard shows which purchases your rupees paid for, first in, first out.'],
  ['Follow the journey', 'Birthdays, results and graduations appear on the child’s timeline until they turn eighteen.'],
  ['Hold the proof', 'A certificate with a QR code, backed by a fingerprint that anyone can verify.'],
];

export default function Landing() {
  usePageTitle('');
  const s = useStore();
  const o = overall(s);
  const people = s.beneficiaries.filter((b) => b.status === 'published').slice(0, 3);
  const causes = s.causes.filter((c) => c.status === 'published').slice(0, 3);
  const birthdays = upcomingMilestones(s, 90).filter((m) => m.type === 'birthday').slice(0, 3);
  const latest = s.donations.filter((d) => d.ledger).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];

  return (
    <>
      {/* ---- Hero: the uploaded landing page, content adapted, structure and styling untouched ---- */}
      <div className="container">
        <HeroVideo />
        <div className="gradient-overlay" />
        <Nav />
        <section className="hero">
          <h1 className="headline animate-fade-rise">
            Give, then <em>watch</em> a life <em>unfold.</em>
          </h1>
          <p className="description animate-fade-rise-delay">
            Every rupee you give is followed to the birthday cake, the schoolbook and the graduation day, fingerprinted on a tamper-proof ledger, and sealed with a certificate anyone can verify.
          </p>
          <Link to="/causes" className="btn btn-hero animate-fade-rise-delay-2">Begin Giving</Link>
        </section>
      </div>

      <div className="landing-section">
        {/* ---- Live numbers ---- */}
        <section className="section-tight">
          <div className="wrap">
            <div className="row-wrap between start" style={{ gap: '2rem' }}>
              <h2 className="h2" style={{ maxWidth: '30rem' }}>Nothing hidden. <em>Everything counted.</em></h2>
              <p className="lead" style={{ maxWidth: '24rem' }}>These figures are live, computed from the same records you can verify one by one.</p>
            </div>
            <div className="strip mt-l">
              <div><div className="stat-value"><CountUp value={o.collected} format={(v) => inrCompact(v)} /></div><div className="stat-label">given by {o.donors} donors</div></div>
              <div><div className="stat-value"><CountUp value={o.utilized} format={(v) => inrCompact(v)} /></div><div className="stat-label">spent, each entry approved by a second person</div></div>
              <div><div className="stat-value"><CountUp value={o.delivered} /></div><div className="stat-label">deliveries handed over and confirmed</div></div>
              <div><div className="stat-value"><CountUp value={o.milestonesDone} /></div><div className="stat-label">milestones celebrated</div></div>
            </div>
            <div className="mt-m"><Link to="/transparency" className="link small">See the full transparency dashboard</Link></div>
          </div>
        </section>

        {/* ---- The loop ---- */}
        <section className="section">
          <div className="wrap">
            <h2 className="h2" style={{ maxWidth: '36rem' }}>From your gift to <em>a child’s day.</em></h2>
            <div className="loop mt-l">
              {LOOP.map(([t, d], i) => (
                <div className="loop-item" key={t}>
                  <span className="n">{i + 1}</span>
                  <h3 className="h4">{t}</h3>
                  <p className="muted small mt-xs">{d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ---- Birthday promise: the one dark moment ---- */}
        <section className="section-tight">
          <div className="wrap">
            <div className="panel ink" style={{ padding: 'clamp(1.75rem, 5vw, 4rem)', borderRadius: '2rem' }}>
              <div className="split even" style={{ gap: '3rem' }}>
                <div>
                  <h2 className="h2" style={{ color: '#fff' }}>Every birthday, <em style={{ color: 'rgba(255,255,255,0.6)' }}>until eighteen.</em></h2>
                  <p className="muted mt-m" style={{ maxWidth: '30rem', lineHeight: 1.7 }}>
                    Each child in our programme receives {BIRTHDAY_PROGRAMME.kit.join(', ').toLowerCase()} on their birthday, every year, delivered with the help of volunteers and our logistics partners. You can watch each kit move from packing to doorstep.
                  </p>
                  <div className="row-wrap mt-l">
                    <Link to="/donate?type=cause&id=c_birthdays" className="btn btn-inverse btn-md">Sponsor a birthday</Link>
                    <Link to="/causes/c_birthdays" className="link-quiet small">How the fund is used</Link>
                  </div>
                </div>
                <div className="col gap-m">
                  <span className="small muted">Coming up</span>
                  {birthdays.length === 0 && <p className="muted small">No birthdays in the next three months.</p>}
                  {birthdays.map((m) => {
                    const b = s.beneficiaries.find((x) => x.id === m.beneficiaryId);
                    const dl = s.deliveries.find((d) => d.id === m.deliveryId);
                    return (
                      <Link key={m.id} to={`/beneficiaries/${b.id}`} className="row between" style={{ borderTop: '1px solid rgba(255,255,255,0.2)', paddingTop: '1rem' }}>
                        <div>
                          <div className="serif" style={{ fontSize: '1.5rem', lineHeight: 1.1 }}>{b.name}, {m.age ? ordinal(m.age) : ''} birthday</div>
                          <div className="small muted">{relDay(m.date)}</div>
                        </div>
                        {dl ? <span className="tag" style={{ color: '#fff', borderColor: 'rgba(255,255,255,0.35)' }}>{dl.status.replace(/_/g, ' ')}</span> : <span className="tag" style={{ color: '#fff', borderColor: 'rgba(255,255,255,0.35)' }}>Kit not yet funded</span>}
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ---- Journeys ---- */}
        <section className="section">
          <div className="wrap">
            <div className="row-wrap between" style={{ alignItems: 'flex-end', gap: '1.5rem' }}>
              <h2 className="h2" style={{ maxWidth: '32rem' }}>Journeys <em>you can follow.</em></h2>
              <Link to="/beneficiaries" className="link small">All beneficiaries</Link>
            </div>
            <div className="grid g3 mt-l">
              {people.map((b) => <TargetCard key={b.id} type="person" item={b} totals={totalsFor(s, 'person', b.id)} next={nextMilestone(s, b.id)} />)}
            </div>
          </div>
        </section>

        {/* ---- Causes ---- */}
        <section className="section-tight">
          <div className="wrap">
            <div className="row-wrap between" style={{ alignItems: 'flex-end', gap: '1.5rem' }}>
              <h2 className="h2" style={{ maxWidth: '32rem' }}>Or fund <em>the many.</em></h2>
              <Link to="/causes" className="link small">All causes</Link>
            </div>
            <div className="grid g3 mt-l">
              {causes.map((c) => <TargetCard key={c.id} type="cause" item={c} totals={totalsFor(s, 'cause', c.id)} />)}
            </div>
          </div>
        </section>

        {/* ---- Proof ---- */}
        {latest && (
          <section className="section">
            <div className="wrap">
              <div className="split even" style={{ alignItems: 'center' }}>
                <div>
                  <h2 className="h2">Proof, <em>not promises.</em></h2>
                  <p className="lead mt-m">When your payment lands, its fingerprint is written to a confidential ledger and anchored on a public blockchain. Your name and details never leave private storage. Only the fingerprint does.</p>
                  <div className="row-wrap mt-l">
                    <Link to={`/verify/${latest.certificate.id}`} className="btn btn-md">Verify a live record</Link>
                    <Link to="/transparency" className="link-quiet small">How verification works</Link>
                  </div>
                </div>
                <div className="panel">
                  <div className="row between"><span className="strong">Latest donation on the ledger</span><StatusTag status={latest.ledger.status} /></div>
                  <p className="tiny muted mt-s">Fingerprint (SHA-256)</p>
                  <p className="hash small" style={{ marginTop: '0.25rem' }}>{latest.ledger.hash}</p>
                  <div className="divider" />
                  <div className="row between small"><span className="muted">Certificate</span><span>{latest.certificate.id}</span></div>
                  <div className="mt-s"><Bar parts={[{ pct: 100 }]} /></div>
                  <p className="tiny muted mt-s">{o.ledgerAnchored} of {o.ledgerTotal} records are anchored on Polygon.</p>
                </div>
              </div>
            </div>
          </section>
        )}

        <section className="band">
          <div className="wrap">
            <h2 className="h2">Begin a <em>journey.</em></h2>
            <div className="mt-l"><Link to="/causes" className="btn btn-lg">Begin Giving</Link></div>
          </div>
        </section>
        <Footer />
      </div>
      <Toaster />
    </>
  );
}
