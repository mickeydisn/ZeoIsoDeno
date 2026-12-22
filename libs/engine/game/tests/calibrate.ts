/**
 * The limits of the timing tests are written for the PC they were set on. A busy PC, or a slow
 * machine of GitHub, is measured first with a small fixed loop, and the limits grow as much.
 */

/** The time of the loop on the reference PC, idle (milliseconds). */
const REFERENCE_MS = 20;

/** A fixed work of the same kind as a step: small objects, a Map, numbers. */
function loop(): number {
  const seen = new Map<string, { n: number }>();
  let sum = 0;
  for (let i = 0; i < 100_000; i++) {
    const k = `${i % 5000},${i % 7}`;
    const e = seen.get(k) ?? { n: 0 };
    e.n += Math.sqrt(i);
    seen.set(k, e);
    sum += e.n;
  }
  return sum;
}

/** A limit in milliseconds, scaled to how fast this machine is right now (never stricter than written). */
export function limit(ms: number): number {
  const runs = [0, 1, 2].map(() => {
    const t0 = performance.now();
    loop();
    return performance.now() - t0;
  });
  return ms * Math.max(1, Math.min(...runs) / REFERENCE_MS);
}
