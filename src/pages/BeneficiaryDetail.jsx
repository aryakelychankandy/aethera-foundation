import { Link, useParams } from 'react-router-dom';
import { Portrait, usePageTitle } from '../components/ui.jsx';
import { Timeline, DeliveryMini } from '../components/domain.jsx';
import { FundMeter, Supporters, UtilList } from '../components/UtilEntry.jsx';
import NotFound from './NotFound.jsx';
import { useAuth } from '../store/hooks.js';
import { deliveriesForBeneficiary, milestonesFor, supportersFor, totalsFor, utilsForBeneficiary } from '../store/selectors.js';
import { ageFrom, fmtDate } from '../lib/format.js';
import { BIRTHDAY_PROGRAMME } from '../config/app.js';

export default function BeneficiaryDetail() {
  const { id } = useParams();
  const { state: s, isAdmin } = useAuth();
  const b = s.beneficiaries.find((x) => x.id === id);
  usePageTitle(b?.name);
  if (!b || (b.status !== 'published' && !isAdmin)) return <NotFound what="profile" />;

  const totals = totalsFor(s, 'person', id);
  const miles = milestonesFor(s, id);
  const utils = utilsForBeneficiary(s, id);
  const supporters = supportersFor(s, 'person', id);
  const active = deliveriesForBeneficiary(s, id).filter((d) => d.status !== 'delivered');
  const done = miles.filter((m) => m.status === 'completed').length;

  return (
    <div className="wrap">
      <header className="page-head">
        <div className="split even" style={{ alignItems: 'end', gap: '2rem' }}>
          <div>
            <div className="row-wrap gap-xs animate-fade-rise">
              <span className="tag">{b.focus}</span><span className="tag">{ageFrom(b.dob)} years old</span><span className="tag">{b.city}, {b.state}</span>
              {b.status !== 'published' && <span className="tag warn">Draft, not public</span>}
            </div>
            <h1 className="title mt-m animate-fade-rise">{b.name}</h1>
            <p className="lead animate-fade-rise-delay">{b.tagline}</p>
            <div className="actions animate-fade-rise-delay-2">
              <Link to={`/donate?type=person&id=${b.id}`} className="btn btn-lg">Give to {b.name.split(' ')[0]}</Link>
              <a href="#journey" className="btn btn-outline btn-lg">Follow the journey</a>
            </div>
          </div>
          <Portrait item={b} ratio="r-43" round="round-lg" />
        </div>
      </header>

      {active.length > 0 && (
        <section className="mt-m" aria-label="Deliveries on the way">
          <div className="panel soft">
            <div className="row-wrap between">
              <div className="row gap-s"><span className="dot live" /><strong className="strong">A delivery is on its way to {b.name.split(' ')[0]}</strong></div>
            </div>
            <div className="grid g2 mt-m">{active.map((d) => <DeliveryMini key={d.id} d={d} />)}</div>
          </div>
        </section>
      )}

      <div className="split mt-xl">
        <div className="col gap-l">
          <section>
            <h2 className="h2">The <em>story.</em></h2>
            <div className="prose mt-m" style={{ maxWidth: '40rem' }}>{b.story.split('\n\n').map((p, i) => <p key={i}>{p}</p>)}</div>
            <div className="row-wrap gap-xs mt-m">{b.needs.map((n) => <span key={n} className="tag">{n}</span>)}</div>
            <p className="tiny muted mt-m">This profile is shared with the guardian’s consent. Private details such as home address and school records are never published.</p>
          </section>

          <section id="journey">
            <h2 className="h2">The <em>journey.</em></h2>
            <p className="muted small mt-s" style={{ maxWidth: '36rem' }}>
              {done} milestones so far. {b.programme ? `The foundation marks every birthday until ${b.name.split(' ')[0]} turns ${BIRTHDAY_PROGRAMME.untilAge}, with ${BIRTHDAY_PROGRAMME.kit.join(', ').toLowerCase()}. ` : ''}Joined {fmtDate(b.createdAt, { month: 'long', year: 'numeric' })}.
            </p>
            <div className="mt-l"><Timeline milestones={miles} /></div>
          </section>

          <section>
            <h2 className="h2">How support <em>was used.</em></h2>
            <p className="muted small mt-s" style={{ maxWidth: '36rem' }}>Spending from {b.name.split(' ')[0]}’s own fund and from cause funds such as birthdays, each logged with proof.</p>
            <div className="mt-m"><UtilList utils={utils} showFund /></div>
          </section>
        </div>

        <aside className="col gap-m sticky">
          <div className="panel">
            <FundMeter totals={totals} />
            <Link to={`/donate?type=person&id=${b.id}`} className="btn btn-md mt-m" style={{ display: 'block' }}>Give to {b.name.split(' ')[0]}</Link>
          </div>
          <div className="panel">
            <h3 className="h4">Supporters</h3>
            <div className="mt-s"><Supporters list={supporters} /></div>
          </div>
        </aside>
      </div>
    </div>
  );
}
