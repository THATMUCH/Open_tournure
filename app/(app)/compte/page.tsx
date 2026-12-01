import { createClient } from "@/lib/supabase/server";
import { getSession, ownDisplayName } from "@/lib/session";
import { AccountSettings } from "./account-settings";

export const metadata = { title: "Mon compte" };

export default async function ComptePage() {
  const [{ user, account }, supabase] = await Promise.all([getSession(), createClient()]);
  // Les métadonnées viennent de `getUser()` : le jeton de `getSession()` peut encore porter l'ancienne valeur après un enregistrement
  const { data } = await supabase.auth.getUser();
  const meta = (data.user?.user_metadata ?? {}) as Record<string, unknown>;
  const str = (k: string) => (typeof meta[k] === "string" ? (meta[k] as string) : "");
  return (
    <AccountSettings
      email={user?.email ?? ""}
      pendingEmail={data.user?.new_email ?? null}
      firstName={str("first_name") || ownDisplayName(account, user) || ""}
      lastName={str("last_name")}
      phone={str("phone")}
    />
  );
}
