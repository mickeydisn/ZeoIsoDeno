/** Who is put in the arena when it opens, at the blocks of the plan: monsters at their nests, guards at their posts. Pure. */
import { type Arena, type Beast } from "../beasts/arena.ts";
import { AWAY } from "../beasts/arenaTypes.ts";
import { COUNTS, SENSES } from "../stealth/guards.ts";
import type { Watch } from "../stealth/watch.ts";
import { type Grand, stands } from "./ground.ts";
import { about, type Plan } from "./plan.ts";

/** The life of the boss, beside that of its dungeon: there is much else to do. */
const BOSS = 0.45;

/** Those of each nest and the boss, none of them there yet (`call` brings them); no seal, no boost. */
export function lurk(plan: Plan): (w: Arena) => void {
  return (w) => {
    plan.nests.forEach((n, i) => {
      for (const role of n.roles) Object.assign(w.add(role, n, i + 1), { wave: true, ...AWAY });
    });
    if (!plan.boss) return;
    const b: Beast = w.add("boss", plan.boss, 0);
    b.life = b.whole *= BOSS;
    Object.assign(b, { wave: true, ...AWAY });
  };
}

/** The guards, each with its round about its block and its neighbours, the things to take and the lamps. */
export function guarded(g: Grand, plan: Plan): (w: Watch) => void {
  return (w) => {
    const { post } = w, grid = g.made.grid;
    plan.guards.forEach((p, k) => {
      // (those whose building stands; all three if none does)
      const built = post.guards.filter((o) => stands(g, o.name)), kinds = built.length ? built : post.guards;
      const guard = kinds[k % kinds.length], keeper = w.keeper(guard, SENSES[guard.sense], p, w.openest(p)[0]);
      const from = about(g, p.block.door, 6).map((o) => Math.floor(o.y - grid.y) * grid.w + Math.floor(o.x - grid.x));
      if (guard.gait === "stand" || guard.gait === "doze" || from.length < 8) keeper.turns = w.openest(p);
      else keeper.round = w.round(p, from, guard.gait === "fly");
    });
    // (each looks away from its block, to where there is most room)
    for (const p of plan.outs) w.keeper(null, post.lookout, p, w.openest(p)[0]);
    w.lamps.push(...plan.lamps.slice(0, COUNTS[g.made.size].lamps));
    for (const p of plan.loot) w.loot.push({ x: p.x, y: p.y, z: w.ground(p.x, p.y), got: 0 });
  };
}
