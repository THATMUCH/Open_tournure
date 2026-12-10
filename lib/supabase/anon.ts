import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/** Anon key only. Public API calls go through SECURITY DEFINER functions, not the service role. */
export function createAnonClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) throw new Error("Could not find the function in the schema cache");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
