import { createClient } from "@supabase/supabase-js";

/**
 * Client « service_role » : contourne la sécurité par ligne. Réservé aux routes appelées par un service
 * extérieur sans session (webhook Stripe). Ne jamais l'utiliser pour une requête d'un utilisateur.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_SERVICE_ROLE_KEY manquante");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
