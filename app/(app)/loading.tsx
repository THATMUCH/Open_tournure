import "./loading.css";
/** Affiché tout de suite pendant le chargement d'une page : le clic répond sans attendre les données. */
export default function Loading() {
  return (
    <div className="stack gap-l" role="status" aria-label="Chargement">
      <div className="stack gap-xs">
        <div className="skeleton loading-title" />
        <div className="skeleton loading-subtitle" />
      </div>
      <div className="grid-auto">
        {[0, 1, 2].map((i) => <div key={i} className="card skeleton loading-card" />)}
      </div>
      <span className="sr-only">Chargement…</span>
    </div>
  );
}
