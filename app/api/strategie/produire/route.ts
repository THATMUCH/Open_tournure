import { api } from "@/lib/api";
import { produceTopic } from "@/lib/produce";
import { produceBody } from "@/lib/schemas";

export const maxDuration = 300;

/**
 * Produit l'article d'un sujet validé. Le client enchaîne les sujets un par un.
 * La réponse est envoyée au fil de l'eau (un espace toutes les 5 s) pour que le proxy
 * de l'hébergeur ne coupe pas la requête, puis se termine par une ligne « RESULT:{json} ».
 */
export const POST = api({ body: produceBody, limit: ["produire", 60, 3600] }, async ({ supabase, user, body }) => {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const beat = setInterval(() => { try { controller.enqueue(encoder.encode(" ")); } catch { /* flux fermé */ } }, 5000);
      controller.enqueue(encoder.encode(" "));
      let out: unknown;
      try {
        out = await produceTopic(supabase, user.id, body.topic_id);
      } catch (e) {
        console.error("[strategie.produire]", e);
        out = { ok: false, reason: "failed", message: "Production impossible, réessayez." };
      }
      clearInterval(beat);
      controller.enqueue(encoder.encode(`\nRESULT:${JSON.stringify(out)}`));
      controller.close();
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" },
  });
});
