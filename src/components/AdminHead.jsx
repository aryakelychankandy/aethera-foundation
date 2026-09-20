export default function AdminHead({ title, lead, actions }) {
  return (
    <header className="page-head">
      <h1 className="title animate-fade-rise">{title}</h1>
      {lead && <p className="lead animate-fade-rise-delay">{lead}</p>}
      {actions && <div className="actions animate-fade-rise-delay-2">{actions}</div>}
    </header>
  );
}
