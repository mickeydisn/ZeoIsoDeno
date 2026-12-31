/** Purpose: where every outpost of the rules stands on the real map, for the seeds 1 to 4, and whether one can walk to it.
 * Command: nice -n 15 deno run -A --no-check agent-tools/mayor/outposts/placement.ts
 * Output: one line per village and seed (distance, size, tiles moved, water, overlap, gate and door), then what fails. */
import { playRules } from "../../../libs/server/play/playRules.ts";
import { realWorld } from "../../../libs/server/play/world.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import { placeOf, settle } from "../../../libs/engine/game/goals/parts.ts";
import { startSpot } from "../../../libs/engine/game/land/startSpot.ts";
import type { GameState } from "../../../libs/engine/game/types.ts";
import { dryPoint } from "../../../libs/engine/generator/map/lands/dryPoint.ts";
import { type VillageSite, villageSite } from "../../../libs/engine/generator/map/lands/villageSite.ts";
import { hasOutpost, outpostSizes, outpostStep } from "../../../libs/engine/generator/voxelBuilding/places/outpostSprite.ts";
import { outpostLayout } from "../../../libs/engine/generator/building/grow/outposts/outpostGraph.ts";
import { outpostOrigin } from "../../../libs/engine/generator/voxelBuilding/places/outpostScene.ts";

/** Levels one step may climb, and tiles about the start the walk looks at. */
const SLOPE = 2, BOX = 420;
const rules = await playRules();
const oldest = Math.max(...(rules.neighbours ?? []).map((n) => n.age));
const villages = (rules.neighbours ?? []).filter((n) => n.outpost && n.age <= oldest);
const fails: string[] = [], drawn = new Map<string, ReturnType<typeof outpostSizes>>(), moved = new Set<string>();
const undrawn = villages.filter((v) => !hasOutpost(v.id)).map((v) => v.id);

for (const v of villages) {
  if (!hasOutpost(v.id)) continue;
  drawn.set(v.id, outpostSizes(v.id, v.outpost!.seed));
  const [small, large] = (["small", "large"] as const).map((size) => outpostLayout(v.id as never, v.outpost!.seed, outpostStep(v.id as never, size)));
  const first = small.houses[0].tiles[0];
  if (!large.houses[0].tiles.some((t) => t.x === first.x && t.y === first.y)) moved.add(v.id);
}

for (const seed of [1, 2, 3, 4]) {
  const world = realWorld(rules, undefined, "bois-vallee", String(seed));
  const natural = world.view.growLand!({ placed: [] } as unknown as GameState).under!;
  const level = (x: number, y: number) => Math.round(natural(x, y)), water = (x: number, y: number) => world.water(x, y);
  const start = startSpot({ x: 0.5, y: 0.5 }, world.view), s = newGame(rules, { seed, start });
  s.age = oldest;
  settle(s, rules, (at) => dryPoint(at, (x, y) => !water(x, y)));
  const home = { x: Math.floor(start.x), y: Math.floor(start.y) };
  const far = (p: { x: number; y: number }) => Math.round(Math.hypot(p.x - home.x, p.y - home.y));
  const sites: { site: VillageSite; wished: { x: number; y: number }; seed: number }[] = [];
  const taken = new Set<string>(), earth = new Map<string, number>(), solid = new Set<string>(), kept = new Set<string>();
  // nearest first, as the player meets them
  for (const v of [...villages].sort((a, b) => far(placeOf(s, rules, a)) - far(placeOf(s, rules, b)))) {
    const sizes = drawn.get(v.id);
    if (!sizes) continue;
    const wished = placeOf(s, rules, v);
    const site = villageSite({ id: v.id, name: v.name, at: wished, seed: v.outpost!.seed, sizes, size: 3 }, { level, water }, { solid: taken, paths: new Set() });
    if (!site) {
      fails.push(`seed ${seed} ${v.id}: no ground`);
      console.log(`seed ${seed} ${v.id.padEnd(16)} far ${far(wished)}: no ground`);
      continue;
    }
    sites.push({ site, wished, seed: v.outpost!.seed });
    for (const [k, l] of Object.entries(site.earth)) earth.set(k, l);
    for (const k of site.plot) earth.set(k, site.level), kept.add(k);
    for (const k of site.place.solid) solid.add(k);
    for (const k of site.plot) taken.add(k);
  }
  const height = (x: number, y: number) => earth.get(`${x},${y}`) ?? level(x, y);
  const seen = new Set([`${home.x},${home.y}`]), todo = [[home.x, home.y]];
  for (const [x, y] of todo) {
    const here = height(x, y);
    for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      const k = `${a},${b}`;
      if (seen.has(k) || Math.abs(a - home.x) > BOX || Math.abs(b - home.y) > BOX || solid.has(k) || water(a, b) || Math.abs(height(a, b) - here) > SLOPE) continue;
      seen.add(k), todo.push([a, b]);
    }
  }
  for (const { site, wished, seed: draw } of sites) {
    const people = site.id as never;
    const [ox, oy] = outpostOrigin(outpostLayout(people, draw, outpostStep(people, "small")));
    const [gx, gy] = outpostLayout(people, draw, outpostStep(people, (["small", "medium", "large"] as const)[site.most - 1])).gate;
    const x = site.at.x + gx - ox, y = site.at.y + gy - oy;
    const gate = [0, 1].some((i) => seen.has(`${x + i},${y - 1}`) || seen.has(`${x + i},${y}`));
    let door = false;
    for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) door ||= seen.has(`${site.trade.x + dx},${site.trade.y + dy}`);
    const wet = site.plot.filter((k) => water(...k.split(",").map(Number) as [number, number])).length;
    const over = site.plot.filter((k) => sites.some((o) => o.site !== site && o.site.place.plot.has(k))).length;
    const shift = Math.round(Math.hypot(site.at.x - wished.x, site.at.y - wished.y));
    console.log(`seed ${seed} ${site.id.padEnd(16)} far ${far(site.at)} size ${site.most} moved ${shift} water ${wet} overlap ${over} gate ${gate ? "ok" : "CUT"} door ${door ? "ok" : "CUT"}`);
    const bad = [site.most < 3 && `size ${site.most}`, wet && "water", over && "overlap", !gate && "gate cut", !door && "door cut"].filter(Boolean);
    if (bad.length) fails.push(`seed ${seed} ${site.id}: ${bad.join(", ")}`);
  }
}
console.log(`\n${villages.length} villages, 4 seeds; not drawn: ${undrawn.join(" ") || "none"}; trading house first elsewhere at large: ${[...moved].join(" ") || "none"}`);
console.log(`${fails.length} fail:\n${fails.join("\n")}`);
