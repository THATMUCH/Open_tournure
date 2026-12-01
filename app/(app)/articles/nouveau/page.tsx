import Link from "next/link";
import { quotaMessage } from "@/lib/credits";
import { creditsLeftOf, getActiveProfile, getSession } from "@/lib/session";
import { Generator } from "./generator";

export const metadata = { title: "Nouvel article" };

export default async function NewArticle({ searchParams }: { searchParams: Promise<{ mot?: string }> }) {
  const { mot } = await searchParams;
  if (!(await getActiveProfile())) {
    return (
      <div className="card empty">
        <h1 className="fs-xl">Il faut d’abord un site.</h1>
        <p className="muted">C’est lui qui donne à l’article le ton de votre marque.</p>
        <Link className="btn btn-primary" href="/sites/nouveau">Ajouter un site</Link>
      </div>
    );
  }
  // Sans forfait ou sans quota : le message d'abord, pas le formulaire (le serveur refuse aussi la rédaction)
  const { account } = await getSession();
  const active = account?.subscription_status === "active" || account?.subscription_status === "trialing";
  if (!account || !active || creditsLeftOf(account) <= 0) {
    const reason = !account || !active ? "no_subscription" : account.plan === "essai" ? "trial_over" : "quota";
    return (
      <div className="card empty">
        <h1 className="fs-xl">{reason === "no_subscription" ? "Choisissez un forfait." : reason === "trial_over" ? "Votre essai est terminé." : "Quota d’articles atteint."}</h1>
        <p className="muted">{quotaMessage("credit", reason)}</p>
        <Link className="btn btn-primary" href="/abonnement">Voir les forfaits</Link>
      </div>
    );
  }
  return <Generator initialKeyword={mot} />;
}
