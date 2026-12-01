import { ApiError } from "./api";

/**
 * Réponse JSON pour un travail long (appel à l'IA). Le proxy de l'hébergeur coupe une requête restée
 * muette trop longtemps et renvoie alors une page HTML : on envoie donc un espace toutes les 4 secondes,
 * puis le JSON à la fin. Les espaces en tête ne gênent pas `res.json()`.
 * Le statut est toujours 200 : une erreur arrive sous la forme `{ "error": "message" }`.
 */
export function keepAliveJson(work: () => Promise<unknown>) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const beat = setInterval(() => { try { controller.enqueue(encoder.encode(" ")); } catch { /* flux fermé */ } }, 4000);
      controller.enqueue(encoder.encode(" "));
      let out: unknown;
      try {
        out = await work();
      } catch (e) {
        if (!(e instanceof ApiError)) console.error("[keepalive]", e);
        out = { error: e instanceof ApiError ? e.message : "Une erreur est survenue, réessayez dans un instant." };
      }
      clearInterval(beat);
      controller.enqueue(encoder.encode(JSON.stringify(out)));
      controller.close();
    },
  });
  return new Response(stream, {
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Accel-Buffering": "no" },
  });
}
