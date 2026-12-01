# Payments with Stripe

Tournure uses **Stripe Checkout** (a page hosted by Stripe), the Stripe **customer portal** (payment method, invoices, cancellation) and a **webhook** that copies the subscription into the `accounts` table. Card data never passes through Tournure.

## One-time setup

1. **Stripe, test mode first.** In the Stripe dashboard, create two products with a **monthly recurring** price:
   - Essential: 29 (excluding tax)
   - Complete: 45 (excluding tax)
   Copy the price ids (`price_…`).
2. **Customer portal**: Settings → Billing → Customer portal. Enable it, and allow cancellation and payment-method updates.
3. **Webhook**: Developers → Webhooks → add `https://<your-site>/api/stripe/webhook` with the events
   `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`. Copy the signing secret (`whsec_…`).
4. **Environment** (set them on the host, then redeploy): `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_ESSENTIEL`, `STRIPE_PRICE_COMPLET`, `SUPABASE_SERVICE_ROLE_KEY` (Supabase → Project Settings → API → `service_role`).
5. Test with the card `4242 4242 4242 4242`, then repeat steps 1, 3 and 4 with the **live** keys.

Until one of these variables is missing, the Subscription page shows that billing is not available yet and nothing else breaks.

## How it works

- `POST /api/abonnement/checkout` creates the Stripe customer once and opens Checkout. If a subscription is already active, it changes the price with proration.
- `POST /api/abonnement/portail` opens the customer portal.
- `POST /api/stripe/webhook` checks the signature, then updates `plan`, `subscription_status`, the monthly quotas and `current_period_end`. Replaying an event is safe.
- Only the account owner pays. Team members see the plan and cannot change it.
- Moving from the trial to a paid plan resets the counters.
- A failed payment (`past_due`) or a cancelled subscription blocks quotas (`quota_left` accepts only `active` and `trialing`).

## Notes

- Existing accounts can be `active` without a Stripe customer. They can subscribe from the Subscription page without losing access first.
- Tax is not calculated automatically. Turn on Stripe Tax and `automatic_tax` if you need it. Displayed prices exclude tax.
