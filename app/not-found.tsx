import Link from "next/link";
import "./not-found.css";

export default function NotFound() {
  return (
    <main className="center-screen">
      <div className="card empty not-found-card">
        <p className="eyebrow">Erreur 404</p>
        <h1 className="fs-xl">Cette page s’est perdue dans l’espace.</h1>
        <Link className="btn btn-primary" href="/tableau-de-bord">Retour au tableau de bord</Link>
      </div>
    </main>
  );
}
