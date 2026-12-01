import { NextResponse } from "next/server";
import { api, dbError } from "@/lib/api";

export const DELETE = api({}, async ({ supabase, params }) => {
  const { error } = await supabase.from("cms_connections").delete().eq("id", params.id);
  if (error) dbError(error, "connexions.delete");
  return NextResponse.json({ ok: true });
});
