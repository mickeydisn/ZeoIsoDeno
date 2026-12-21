/**
 * The end of a building site: it stands, and the age may change. Shared by the player's hands
 * (state.ts) and the citizens who help to build (workers.ts).
 */
import type { Ctx } from "./ctx.ts";
import type { BuildDef, Placed } from "./types.ts";

/** A building site is done: it stands, and the age may change. */
export function finishBuild(c: Ctx, p: Placed, def: BuildDef) {
  const { s, rules } = c;
  p.built = true;
  c.events.push({ type: "built", id: p.id, build: p.build });
  if (def.ageUp !== undefined && def.ageUp > s.age) {
    s.age = def.ageUp;
    c.events.push({ type: "ageUp", age: s.age, builds: rules.builds.filter((b) => b.age === s.age).map((b) => b.id) });
  }
}
