/** What the performance line of the left column says, and what counts as a spike. Pure: one sample a second. */

export interface PerfSample {
  /** ms of the page's clock. */
  at: number;
  /** Pictures drawn in the second; those that followed each other, their mean and longest wait (ms). */
  fps: number;
  followed: number;
  wait: number;
  late: number;
  /** The longest step of the page, ms. */
  page: number;
  /** MB of the page's memory (null: the browser does not say) and of the pictures of the drawing worker, its canvases included. */
  heap: number | null;
  drawing: number;
  /** What was going on. */
  context: string;
}
export interface Spike {
  at: number;
  kind: "slow" | "drop" | "memory";
  text: string;
  context: string;
}

export const SLOW_MS = 100, JUMP_MB = 30, KEPT = 10, KEPT_MS = 120_000;
/** A picture that follows another comes in 16.7 ms: a mean wait over this, on enough of them, is a drop. */
const DROP_WAIT = 28, ENOUGH = 10;
/** The line keeps the colour of a spike this long (ms). */
const LINGER = 3000;

export function spikesOf(before: PerfSample | null, now: PerfSample): Spike[] {
  const out: Spike[] = [], add = (kind: Spike["kind"], text: string) => out.push({ at: now.at, kind, text, context: now.context });
  if (Math.max(now.late, now.page) > SLOW_MS) add("slow", now.page >= now.late ? `page bloquée ${Math.round(now.page)} ms` : `image lente ${Math.round(now.late)} ms`);
  if (now.followed >= ENOUGH && now.wait > DROP_WAIT) add("drop", `images en baisse (${now.fps} img/s)`);
  // two samples far apart (the page was hidden) say nothing of a jump
  if (before && now.at - before.at < 2500) {
    for (const [name, a, b] of [["mémoire", before.heap, now.heap], ["mémoire du dessin", before.drawing, now.drawing]] as const) {
      const d = a === null || b === null ? 0 : Math.round(b - a);
      if (Math.abs(d) >= JUMP_MB) add("memory", d > 0 ? `${name} +${d} Mo` : `${name} libérée ${d} Mo`);
    }
  }
  return out;
}

/** The last ones, of the last two minutes. */
export const remember = (kept: Spike[], more: Spike[], now: number): Spike[] => [...kept, ...more].filter((s) => now - s.at <= KEPT_MS).slice(-KEPT);

/** The line: its figures, its colour and the word that says it without the colour. */
export function lineOf(s: PerfSample, spikes: Spike[]): { tone: "ok" | "warn" | "bad"; word: string; text: string } {
  const recent = spikes.filter((x) => s.at - x.at < LINGER), has = (k: Spike["kind"]) => recent.some((x) => x.kind === k);
  const worst = Math.round(Math.max(s.late, s.page));
  // a scene that does not move is not drawn: 0 pictures is no fault
  const pictures = s.followed || s.fps >= 5 ? `${s.fps} img/s` : "au repos";
  const memory = `${s.heap === null ? "" : ` · jeu ${Math.round(s.heap)} Mo`} · images ${Math.round(s.drawing)} Mo`;
  return {
    tone: has("slow") ? "bad" : recent.length ? "warn" : "ok",
    word: has("slow") ? "! lent" : has("drop") ? "! saccades" : has("memory") ? "! mémoire" : "ok",
    text: `${pictures} · ${worst} ms${memory}`,
  };
}
