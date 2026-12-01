import { longDate } from "@/lib/format";
import { PLANS, TRIAL, type PlanId } from "@/lib/plans";
import { getSession } from "@/lib/session";
import { stripeConfigured } from "@/lib/stripe";
import { PaymentNotice } from "./payment-notice";
import { CancelToggle, ChoosePlan, ManageSubscription } from "./plan-actions";
import "./page.css";
import { ProgressBar } from "@/components/atoms/progress-bar";

export const metadata = { title: "Abonnement" };

export default async function Abonnement({ searchParams }: { searchParams: Promise<{ paiement?: string }> }) {
  const { paiement } = await searchParams;
  const { user, account } = await getSession();
  const canPay = stripeConfigured();
  const isOwner = !!user && account?.user_id === user.id;
  const status = account?.subscription_status;
  const trial = account?.plan === "essai";
  const ended = status === "canceled";
  const subscribed = !!account?.stripe_customer_id && !trial && !ended;
  const cancelAt = account?.cancel_at ? new Date(account.cancel_at) : null;
  const current: PlanId = account?.plan === "image" ? "image" : "essentiel";
  // Abonnés Stripe : le cycle suit la date de facturation ; sinon, 1er du mois suivant
  const renewal = account?.current_period_end && !ended && !trial ? new Date(account.current_period_end) : new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1);
  const quotas = [
    { label: "Articles", used: account?.credits_used ?? 0, total: account?.monthly_credits ?? 0 },
    { label: "Images", used: account?.images_used ?? 0, total: account?.monthly_images ?? 0 },
    { label: "Analyses de mots-clés", used: account?.analyses_used ?? 0, total: account?.monthly_analyses ?? 0 },
  ].filter((q) => q.total > 0);

  return (
    <>
      <header className="stack gap-xs">
        <h1 className="page-title">Abonnement</h1>
        <p className="muted">Chaque mois : des articles, des images et des analyses de mots-clés. Les plans et leurs régénérations sont inclus.</p>
      </header>

      <PaymentNotice paiement={paiement} />
      {status === "past_due" && <p className="alert alert-warn" role="alert">Le dernier paiement a échoué. Mettez à jour votre moyen de paiement pour retrouver l’accès à vos quotas.</p>}
      {ended && <p className="alert alert-warn" role="alert">Votre abonnement est terminé : votre compte n’a plus de forfait. Choisissez un forfait pour reprendre la rédaction.</p>}
      {cancelAt && !ended && <p className="alert alert-warn" role="status">Votre forfait prend fin le {longDate(cancelAt)}. Vous gardez l’accès jusque-là, puis votre compte n’aura plus de forfait.</p>}

      <section className="card card-pad stack gap-s plans-quota" aria-label="Consommation du mois">
        <div className="row justify-between">
          <div className="stack"><span className="hint">Ce mois-ci</span><span className="display fs-l">{trial ? "Essai gratuit" : ended ? "Aucun forfait" : `Forfait ${PLANS[current].name}`}</span></div>
          <span className={`badge ${trial || status === "past_due" || ended ? "badge-warn" : "badge-ok"}`}>{trial ? "Essai" : status === "past_due" ? "Paiement échoué" : ended ? "Sans forfait" : "Actif"}</span>
        </div>
        {quotas.map((q) => {
          const left = Math.max(0, q.total - q.used);
          return (
            <span key={q.label} className="stack gap-xxs">
              <span className="row justify-between"><strong>{q.label}</strong><span className="muted">{left} restant{left > 1 ? "s" : ""} sur {q.total}</span></span>
              <ProgressBar value={q.total ? (left / q.total) * 100 : 0} />
            </span>
          );
        })}
        {trial
          ? <span className="hint">Votre essai comprend {TRIAL.articles} article, {TRIAL.images} image et {TRIAL.analyses} analyses, une seule fois : ils ne sont pas renouvelés. Pour continuer, choisissez un forfait ci-dessous.</span>
          : ended ? null
          : cancelAt ? <span className="hint">Les compteurs ne seront pas renouvelés : l’abonnement s’arrête le {longDate(cancelAt)}.</span>
          : <span className="hint">{account?.current_period_end ? "Prochain renouvellement et remise à zéro des compteurs" : "Les compteurs repartent à zéro"} le {longDate(renewal)}.</span>}
        {subscribed && isOwner && canPay && (
          <div className="row gap-sm wrap">
            <ManageSubscription />
            <CancelToggle cancelling={!!cancelAt} endLabel={longDate(renewal)} />
          </div>
        )}
      </section>

      <section className="stack gap-s" aria-label="Forfaits">
        <h2 className="fs-l">Les forfaits</h2>
        <div className="grid-auto gap-s grid-min-320">
          {Object.values(PLANS).map((p) => {
            const mine = !trial && !ended && p.id === current;
            return (
              <article key={p.id} className={`card card-pad stack gap-s${mine ? " card-active" : ""}`} aria-current={mine ? "true" : undefined}>
                <div className="row justify-between items-start gap-xs">
                  <div className="stack gap-xxs">
                    <h3 className="display fs-l">{p.name}</h3>
                    <span className="hint">{p.tagline}</span>
                  </div>
                  {mine && <span className="badge badge-ok flex-none">Votre forfait</span>}
                </div>
                <span><span className="display fs-xxl">{p.price} €</span> <span className="hint">HT par mois</span></span>
                <ul className="muted gap-xxs bullet-list">
                  {p.features.map((f) => <li key={f}>{f}</li>)}
                </ul>
                {!mine && (isOwner && canPay
                  ? <ChoosePlan plan={p.id} label={trial || ended ? `Choisir ${p.name}` : `Passer au forfait ${p.name}`} confirm={subscribed ? `Passer au forfait ${p.name} pour ${p.price} € HT/mois ? La différence est facturée au prorata.` : undefined} hint={subscribed ? "Changement immédiat, facturé au prorata." : "Paiement sécurisé par Stripe. Résiliable à tout moment."} />
                  : (
                    <div className="stack gap-xxs mt-auto">
                      <button type="button" className="btn btn-secondary" disabled>{isOwner ? "Bientôt disponible" : "Réservé au propriétaire"}</button>
                      <span className="hint">{isOwner ? "Le paiement en ligne arrive bientôt : contactez-nous pour activer votre forfait." : "Seul le propriétaire du compte peut changer de forfait."}</span>
                    </div>
                  ))}
              </article>
            );
          })}
        </div>
      </section>
    </>
  );
}
