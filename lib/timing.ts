/** Mesure le temps d'une étape serveur et l'écrit dans la console quand PERF_LOG=1 (diagnostic de lenteur). */
export async function timed<T>(label: string, fn: () => Promise<T>): Promise<T> {
  if (process.env.PERF_LOG !== "1") return fn();
  const start = performance.now();
  try {
    return await fn();
  } finally {
    console.log(`[perf] ${label} ${Math.round(performance.now() - start)} ms`);
  }
}
