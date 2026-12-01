import { NextResponse } from "next/server";
import { api, dbError } from "@/lib/api";
import { topicCreate } from "@/lib/schemas";

/** Ajoute un sujet à la main. */
export const POST = api({ body: topicCreate }, async ({ supabase, user, body }) => {
  const { data, error } = await supabase.from("strategy_topics")
    .insert({ user_id: user.id, profile_id: body.profile_id, keyword: body.keyword, intent: body.intent ?? "informer", source: "manuel", status: "valide", planned_for: body.planned_for ?? null })
    .select("*").single();
  if (error) dbError(error, "strategie.create");
  return NextResponse.json({ topic: data });
});
