import { NextResponse } from "next/server";
import { api, dbError } from "@/lib/api";
import { accountProfileBody } from "@/lib/schemas";

/**
 * Informations personnelles : prénom, nom et téléphone vivent dans les métadonnées de l'utilisateur (pas de migration),
 * et le prénom est reporté dans `accounts.display_name`, que la barre latérale affiche.
 */
export const PATCH = api({ body: accountProfileBody, limit: ["compte-profil", 30, 3600] }, async ({ supabase, user, body }) => {
  const { error } = await supabase.auth.updateUser({ data: { first_name: body.first_name, last_name: body.last_name, phone: body.phone } });
  if (error) return dbError(error, "compte");
  // Sans prénom, on revient au nom par défaut (début de l'adresse e-mail)
  const display = body.first_name || (user.email ?? "").split("@")[0] || null;
  // Un membre d'équipe n'a pas de ligne `accounts` à lui : la mise à jour ne touche alors rien, sans erreur
  const { error: accError } = await supabase.from("accounts").update({ display_name: display }).eq("user_id", user.id);
  if (accError) return dbError(accError, "compte.display_name");
  return NextResponse.json({ ok: true });
});
