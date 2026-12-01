import { NextResponse } from "next/server";
import { availableModels } from "@/lib/ai";
import { api, dbError, fail } from "@/lib/api";
import { aiModelBody } from "@/lib/schemas";

/** Choix du modèle d'IA du compte. Un champ vide revient au modèle par défaut du serveur. */
export const PATCH = api({ body: aiModelBody, limit: ["compte-ia", 30, 3600] }, async ({ supabase, user, body }) => {
  const choice = body.ai_model || null;
  if (choice && !availableModels().some((m) => m.id === choice)) return fail(400, "Ce modèle n'est pas disponible sur ce serveur.");
  const { data, error } = await supabase.from("accounts").update({ ai_model: choice }).eq("user_id", user.id).select("user_id");
  if (error) return dbError(error, "compte.ia");
  // Un membre d'équipe n'a pas de ligne `accounts` : la mise à jour ne touche rien, c'est le titulaire qui choisit
  if (!data?.length) return fail(403, "Seul le titulaire du compte peut choisir le modèle d'IA.");
  return NextResponse.json({ ok: true });
});
