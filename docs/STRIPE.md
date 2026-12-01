# Stripe

Billing is optional. When the variables below are set, the subscription page can start Checkout and a webhook keeps the account in sync.

1. Create a Stripe account and two monthly prices (Essential and Complete). Copy each `price_...` id.
2. Add a webhook endpoint pointing at `https://<your-origin>/api/stripe/webhook`. Subscribe it to the subscription lifecycle events Checkout and the customer portal emit (`checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`).
3. Copy the webhook signing secret.
4. Set these environment variables and rebuild:

   - `STRIPE_SECRET_KEY`
   - `STRIPE_WEBHOOK_SECRET`
   - `STRIPE_PRICE_ESSENTIEL`
   - `STRIPE_PRICE_COMPLET`
   - `SUPABASE_SERVICE_ROLE_KEY` (Supabase → Project Settings → API → `service_role`)

The service role key bypasses row-level security. It is used only by the webhook, which has no user session. Do not expose it to the browser and do not commit it.

Use Stripe test keys until a payment succeeds end to end. Then switch to live keys and a live webhook.
