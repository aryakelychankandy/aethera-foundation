import { Link } from 'react-router-dom';
import { usePageTitle } from '../components/ui.jsx';

export default function NotFound({ what = 'page' }) {
  usePageTitle('Not found');
  return (
    <div className="wrap section narrow">
      <h1 className="title animate-fade-rise">We can’t find <em>that {what}.</em></h1>
      <p className="lead mt-m animate-fade-rise-delay">It may have moved, or the link may be incomplete. Start again from the causes or the children we support.</p>
      <div className="row-wrap mt-l animate-fade-rise-delay-2">
        <Link to="/causes" className="btn btn-md">Browse causes</Link>
        <Link to="/beneficiaries" className="btn btn-outline btn-md">Browse beneficiaries</Link>
      </div>
    </div>
  );
}
