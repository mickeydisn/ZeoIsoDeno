/** The work on a building site, by the player's hands (state.ts) or by a citizen (siteHelp.ts). */
import { quartersChanged } from "./quarters.ts";
import type { Ctx } from "./ctx.ts";
import { scaleCost } from "./difficulty.ts";
import { count, remove } from "./inventory.ts";
import { monumentsOf } from "./rules.ts";
import { used } from "./stats.ts";
import type { BuildDef, GameState, Placed, Point, Stack } from "./types.ts";

/** Reserves farther than this from a monument do not send it materials (the carriers' round trip). */
export const DELIVERY_RADIUS = 30;

/** The stocks that can pay a monument standing at `here`: the built ones within DELIVERY_RADIUS. */
export const reservesNear = (s: GameState, here: Point): Placed[] =>
  s.placed.filter((q) => q.built && q.store.length && Math.hypot(q.x - here.x, q.y - here.y) <= DELIVERY_RADIUS);

/** What a stage can be paid with: the bag and the stocks `depots`. */
export const held = (s: GameState, depots: readonly Placed[], id: string): number =>
  count(s.inventory, id) + depots.reduce((n, q) => n + (q.store.find((x) => x.id === id)?.n ?? 0), 0);

/**
 * The materials of the next stage of a monument: first from the player's bag, then from the built
 * reserves within DELIVERY_RADIUS (the carriers bring them). All of them or nothing. Returns true when paid.
 */
function deliver(c: Ctx, p: Placed, cost: readonly Stack[]): boolean {
  const { s } = c;
  const depots = reservesNear(s, p);
  if (cost.some((st) => held(s, depots, st.id) < st.n)) return false;
  for (const st of cost) {
    let left = st.n;
    const fromBag = Math.min(left, count(s.inventory, st.id));
    if (fromBag > 0) s.inventory = remove(s.inventory, st.id, fromBag)!;
    left -= fromBag;
    for (const q of depots) {
      if (left <= 0) break;
      const slot = q.store.find((x) => x.id === st.id);
      if (!slot) continue;
      const take = Math.min(left, slot.n);
      slot.n -= take;
      left -= take;
      if (slot.n <= 0) q.store = q.store.filter((x) => x !== slot);
    }
    used(c, st.id, st.n);
  }
  return true;
}

/** Is the work of this monument stopped, waiting for the materials of its next stage? */
export function waitingStage(def: BuildDef, p: Placed): boolean {
  const n = def.stages?.length ?? 0;
  return n > 0 && p.stage !== undefined && p.stage < n && p.progress >= p.stage / n - 1e-9;
}

/** `seconds` of work on the site `p`. The last one finishes it, and opens the next age when it is a totem. */
export function buildOn(c: Ctx, p: Placed, def: BuildDef, seconds: number): void {
  const { s, rules } = c;
  if (p.due) return; // a ghost waits for its pieces (see builders.ts)
  const n = def.stages?.length ?? 0;
  if (n > 0 && p.stage !== undefined) {
    // a monument in stages: the work stops at the end of a stage until the next one is paid
    for (let left = seconds; left > 1e-9;) {
      // the last step of some great works waits for the feast of the town (street.ts)
      const ceiling = p.stage >= n ? (def.fete && (s.city?.fete ?? 0) < def.fete ? 0.99 : 1) : p.stage / n;
      const use = Math.min(left, Math.max(0, (ceiling - p.progress) * def.seconds));
      p.progress = Math.min(ceiling, p.progress + use / def.seconds);
      left -= use;
      if (p.stage >= n || p.progress < ceiling - 1e-9) break;
      if (!deliver(c, p, scaleCost(def.stages![p.stage].cost, p.costFactor))) break;
      p.stage++;
      c.events.push({ type: "stage", id: p.id, build: p.build, stage: p.stage, of: n });
    }
  } else {
    p.progress = Math.min(1, p.progress + seconds / def.seconds);
  }
  if (p.progress < 1 - 1e-9) return;
  p.progress = 1;
  p.built = true;
  quartersChanged(s);
  delete p.first;
  c.events.push({ type: "built", id: p.id, build: p.build });
  if (def.ageUp !== undefined && def.ageUp > s.age && monumentsOf(rules, def.ageUp).every((m) => s.placed.some((q) => q.built && q.build === m.id))) {
    s.age = def.ageUp;
    c.events.push({ type: "ageUp", age: s.age, builds: rules.builds.filter((b) => b.age === s.age).map((b) => b.id) });
  }
}

/** Rites: a built monument holds one every `rite.every` seconds (the timer is `Placed.cycle`). */
export function stepRites(c: Ctx, dt: number): void {
  for (const p of c.s.placed) {
    const rite = p.built ? c.rules.builds.find((b) => b.id === p.build)?.rite : undefined;
    if (!rite) continue;
    p.cycle = (p.cycle ?? 0) + dt;
    if (p.cycle >= rite.every) {
      p.cycle -= rite.every;
      c.events.push({ type: "rite", id: p.id, build: p.build });
    }
  }
}
