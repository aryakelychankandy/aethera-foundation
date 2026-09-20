import { Link, useParams } from 'react-router-dom';
import { Portrait, usePageTitle } from '../components/ui.jsx';
import { FundMeter, Supporters, UtilList } from '../components/UtilEntry.jsx';
import NotFound from './NotFound.jsx';
import { useAuth } from '../store/hooks.js';
import { supportersFor, totalsFor, utilsFor } from '../store/selectors.js';
import { inr } from '../lib/format.js';

export default function CauseDetail() {
  const { id } = useParams();
  const { state: s, isAdmin } = useAuth();
  const c = s.causes.find((x) => x.id === id);
  usePageTitle(c?.title);
  if (!c || (c.status !== 'published' && !isAdmin)) return <NotFound what="cause" />;
  const totals = totalsFor(s, 'cause', id);
  const utils = utilsFor(s, 'cause', id, 'approved').sort((a, b) => new Date(b.date) - new Date(a.date));
  const supporters = supportersFor(s, 'cause', id);

  return (
    <div className="wrap">
      <header className="page-head">
        <div className="row-wrap gap-xs animate-fade-rise"><span className="tag">{c.category}</span><span className="tag">{c.location}</span>{c.status !== 'published' && <span className="tag warn">Draft, not public</span>}</div>
        <h1 className="title mt-m animate-fade-rise">{c.title}</h1>
        <p className="lead animate-fade-rise-delay">{c.summary}</p>
      </header>

      <div className="split">
        <div className="col gap-l">
          <Portrait item={c} ratio="r-21" round="round-lg" />
          <div className="prose" style={{ maxWidth: '40rem' }}>
            {c.description.split('\n\n').map((p, i) => <p key={i}>{p}</p>)}
          </div>
          <section>
            <h2 className="h2">How this fund <em>has been used.</em></h2>
            <p className="muted small mt-s" style={{ maxWidth: '36rem' }}>Every entry below was logged by one person, approved by another, and fingerprinted on the ledger. Open a photo or invoice to see it.</p>
            <div className="mt-m"><UtilList utils={utils} /></div>
          </section>
        </div>

        <aside className="col gap-m sticky">
          <div className="panel">
            <FundMeter totals={totals} />
            {c.impactUnit && <p className="small mt-m"><b className="strong">{inr(c.impactUnit.cost)}</b> pays for one {c.impactUnit.label}.</p>}
            <Link to={`/donate?type=cause&id=${c.id}`} className="btn btn-md mt-m" style={{ display: 'block' }}>Give to this cause</Link>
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
