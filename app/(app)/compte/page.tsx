import { availableModels, resolveModel } from "@/lib/ai";
import { createClient } from "@/lib/supabase/server";
import { getSession, ownDisplayName } from "@/lib/session";
import { ApiTokens } from "@/components/organisms/api-tokens/api-tokens";
import { SpendPanel } from "@/components/organisms/spend-panel/spend-panel";
import { AccountSettings } from "./account-settings";

export const metadata = { title: "Mon compte" };

export default async function ComptePage() {
  const [{ user, account }, supabase] = await Promise.all([getSession(), createClient()]);
  // Les métadonnées viennent de `getUser()` : le jeton de `getSession()` peut encore porter l'ancienne valeur après un enregistrement
  const { data } = await supabase.auth.getUser();
  const meta = (data.user?.user_metadata ?? {}) as Record<string, unknown>;
  const str = (k: string) => (typeof meta[k] === "string" ? (meta[k] as string) : "");
  const models = availableModels();
  const { data: sites } = await supabase.from("brand_profiles").select("id, name, spend_limit_usd").order("name");
  return (
    <>
    <AccountSettings
      email={user?.email ?? ""}
      pendingEmail={data.user?.new_email ?? null}
      firstName={str("first_name") || ownDisplayName(account, user) || ""}
      lastName={str("last_name")}
      phone={str("phone")}
      ai={{
        models: models.map((m) => ({ id: m.id, provider: m.providerLabel })),
        selected: account?.ai_model ?? "",
        effective: models.length ? resolveModel(account?.ai_model).id : null,
        editable: Boolean(account && user && account.user_id === user.id),
      }}
    />
    <SpendPanel sites={(sites ?? []).map((site) => ({ id: site.id as string, name: site.name as string, spend_limit_usd: site.spend_limit_usd == null ? null : Number(site.spend_limit_usd) }))} />
    <ApiTokens />
    </>
  );
}
