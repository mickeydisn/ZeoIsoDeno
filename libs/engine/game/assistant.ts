/**
 * The assistant: looks at what stands still and suggests up to 3 things to build, with a free place.
 * It only reads the state.
 *
 *   suggest(state, rules, view?) -> [{ why, prefab | build, x, y }]   (`why` is a text code)
 */
import { siteRefused } from "./clearing.ts";
import { phaseOf } from "./clock.ts";
import { isFire } from "./arrivals.ts";
import { bedsOf } from "./walking.ts";
import { prefabSites, prefabsOpen } from "./blueprint.ts";
import { centerOf, tileKey } from "./graph.ts";
import { itemAge } from "./levels.ts";
import { isLit } from "./light.ts";
import { supplyAround } from "./supply.ts";
import { inQuarter } from "./quarterOpen.ts";
import { availableBuilds } from "./state.ts";
import type { BuildDef, GameState, Placed, Point, Rules, WorldView } from "./types.ts";

export interface Suggestion {
  why: "suggest_beds" | "suggest_store" | "suggest_supply" | "suggest_light";
  build?: string;
  prefab?: string;
  /** A composed building that stands and takes the part: its window is what to open. */
  open?: number;
  x: number;
  y: number;
}

const SEARCH = 12;

export function suggest(s: GameState, rules: Rules, view?: WorldView): Suggestion[] {
  const out: Suggestion[] = [];
  const open = availableBuilds(s, rules);
  const taken = new Set([...s.placed.flatMap((p) => p.cells.map((k) => tileKey(k.x, k.y))), ...Object.keys(s.paths)]);
  const free = (cells: Point[]) => cells.every((k) => !taken.has(tileKey(k.x, k.y))) && !siteRefused(view, cells);
  /** The free place nearest to `from`, ring after ring. */
  const spot = (from: Point, fits: (x: number, y: number) => boolean): Point | null => {
    const cx = Math.round(from.x), cy = Math.round(from.y);
    for (let r = 2; r <= SEARCH; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dy = -r; dy <= r; dy++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r && fits(cx + dx, cy + dy)) return { x: cx + dx, y: cy + dy };
      }
    }
    return null;
  };
  const one = (why: Suggestion["why"], solo: BuildDef | undefined, near: Placed) => {
    if (!solo || out.length >= 3) return;
    // a composed building does its work: that one is advised, or its window when it stands
    const q = isFire(solo) ? null : inQuarter(s, rules, solo.id), def = q?.quarter ?? solo;
    if (out.some((o) => o.build === def.id)) return;
    if (q?.placed) return void out.push({ why, build: def.id, open: q.placed.id, ...centerOf(q.placed) });
    // a post goes only where it finds enough around it, or the advice could not be followed
    const ex = def.extractor;
    const fed = (x: number, y: number) => !ex || !view?.near || supplyAround(s, rules, view, ex, { x: x + 0.5, y: y + 0.5 }, [{ x, y }])! >= ex.need;
    const at = spot(centerOf(near), (x, y) => free([{ x, y }]) && fed(x, y));
    if (at) out.push({ why, build: def.id, ...at });
  };
  const defOf = (p: Placed) => rules.builds.find((b) => b.id === p.build);

  // no free bed: a row of houses, or one home
  const fire = s.placed.find((p) => p.built && isFire(defOf(p)));
  const beds = s.placed.reduce((n, p) => n + bedsOf(s, rules, p), 0);
  if (fire && s.citizens.length >= beds) {
    const row = prefabsOpen(s.age, s.unlocks, rules).find((p) => p.builds.length > 1 && p.builds.every((b) => open.some((o) => o.id === b.build && o.houses)));
    const at = row && spot(centerOf(fire), (x, y) => prefabSites(row, x, y).every((site) => free(site.cells)));
    if (row && at) out.push({ why: "suggest_beds", prefab: row.id, ...at });
    else one("suggest_beds", open.filter((b) => b.houses).at(-1), fire);
  }
  // a full reserve: another one beside it
  const full = s.citizens.find((z) => (z.why?.code === "reserve_full" || z.why?.code === "store_age_full") && z.depot !== null);
  const depot = full && s.placed.find((p) => p.id === full.depot);
  if (depot) one("suggest_store", open.filter((b) => b.role === "depot" && !b.archive && (!b.storeAge || !full!.carry || b.storeAge === itemAge(rules, full!.carry.id))).at(-1), depot);
  // a workshop whose input nobody makes: its producer
  for (const p of s.placed) {
    for (const st of p.built ? defOf(p)?.workshop?.in ?? [] : []) {
      const gives = (d: BuildDef | undefined) => d?.extractor?.item === st.id || !!d?.workshop?.out.some((o) => o.id === st.id);
      if (!s.placed.some((q) => gives(defOf(q)))) one("suggest_supply", open.find(gives), p);
    }
  }
  // a post or a workshop in the dark: said during the night only ("il fait noir ici")
  if (s.age >= (rules.settings.nightFrom ?? Infinity) && phaseOf(s.time, rules.settings, s.clockStart) === "night") {
    const dark = s.placed.find((p) => p.built && (defOf(p)?.extractor || defOf(p)?.workshop) && !isLit(s, rules, p));
    if (dark) one("suggest_light", open.find((b) => b.light), dark);
  }
  return out;
}
