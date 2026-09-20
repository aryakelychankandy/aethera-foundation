import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Empty, Seg, usePageTitle } from '../components/ui.jsx';
import { TargetCard } from '../components/domain.jsx';
import { useStore } from '../store/hooks.js';
import { nextMilestone, totalsFor } from '../store/selectors.js';

export default function Explore({ kind }) {
  const people = kind === 'beneficiaries';
  usePageTitle(people ? 'Beneficiaries' : 'Causes');
  const s = useStore();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');

  const items = useMemo(() => (people ? s.beneficiaries : s.causes).filter((x) => x.status === 'published'), [s, people]);
  const cats = ['All', ...new Set(items.map((i) => (people ? i.focus : i.category)))];
  const shown = items.filter((i) => {
    const text = (people ? [i.name, i.tagline, i.city, ...(i.needs || [])] : [i.title, i.summary, i.location, i.category]).join(' ').toLowerCase();
    return (cat === 'All' || (people ? i.focus : i.category) === cat) && text.includes(q.trim().toLowerCase());
  });

  return (
    <div className="wrap">
      <header className="page-head">
        <h1 className="title animate-fade-rise">
          {people ? <>Children, <em>known by name.</em></> : <>Causes worth <em>funding.</em></>}
        </h1>
        <p className="lead animate-fade-rise-delay">
          {people
            ? 'Every profile is shared with the guardian’s consent. Give to one child and follow their birthdays, results and graduations until they turn eighteen.'
            : 'Pooled funds with a clear purpose. See exactly what has been spent, with invoices and photos, before you give a rupee.'}
        </p>
        <div className="actions animate-fade-rise-delay-2">
          <Seg label="Browse" value={kind} onChange={(v) => navigate(`/${v}`)} options={[{ value: 'causes', label: 'Causes' }, { value: 'beneficiaries', label: 'Beneficiaries' }]} />
        </div>
      </header>

      <div className="row-wrap between" style={{ marginBottom: '2rem' }}>
        <div className="row-wrap gap-xs">
          {cats.map((c) => <button key={c} type="button" className={`chip ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}>{c}</button>)}
        </div>
        <input className="input" style={{ maxWidth: '18rem', borderRadius: '9999px' }} type="search" placeholder={people ? 'Search by name, city or need' : 'Search causes'} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
      </div>

      {shown.length === 0 ? (
        <Empty title="Nothing matches">Try a different word, or clear the filter to see everything.</Empty>
      ) : (
        <div className="grid g3">
          {shown.map((i) => (
            <TargetCard key={i.id} type={people ? 'person' : 'cause'} item={i} totals={totalsFor(s, people ? 'person' : 'cause', i.id)} next={people ? nextMilestone(s, i.id) : null} />
          ))}
        </div>
      )}
    </div>
  );
}
