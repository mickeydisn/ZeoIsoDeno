/** The work on a building site, by the player's hands (state.ts) or by a citizen (workers.ts). */
import type { Ctx } from "./ctx.ts";
import type { BuildDef, Placed } from "./types.ts";

/** `seconds` of work on the site `p`. The last one finishes it, and opens the next age when it is a totem. */
export function buildOn(c: Ctx, p: Placed, def: BuildDef, seconds: number): void {
  const { s, rules } = c;
  p.progress = Math.min(1, p.progress + seconds / def.seconds);
  if (p.progress < 1 - 1e-9) return;
  p.progress = 1;
  p.built = true;
  c.events.push({ type: "built", id: p.id, build: p.build });
  if (def.ageUp !== undefined && def.ageUp > s.age) {
    s.age = def.ageUp;
    c.events.push({ type: "ageUp", age: s.age, builds: rules.builds.filter((b) => b.age === s.age).map((b) => b.id) });
  }
}
