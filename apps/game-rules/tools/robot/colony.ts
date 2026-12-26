/**
 * After the rocket: ten minutes more at home to fill the hold, the flight to a planet, then its goals (the quarry, the
 * lenses or the lime, the beacon, and what isoRules.ts adds after it). The player's actions only, like the rest.
 */
import { growMissing } from "../../../../libs/engine/game/growing.ts";
import { rulesOn } from "../../../../libs/engine/game/planets.ts";
import type { Rules, Stack } from "../../../../libs/engine/game/types.ts";
import type { Brain } from "./brain.ts";
import { Player } from "./player.ts";
import type { RobotWorld } from "./world.ts";

/** What each planet has of its own: the vein, its post, its oven and what comes out of it. */
const OWN: Record<string, { ore: string; post: string; oven: string; made: string }> = {
  lune: { ore: "selenite", post: "selenite_quarry", oven: "lens_oven", made: "moon_lens" },
  oceane: { ore: "coral", post: "coral_post", oven: "lime_kiln", made: "lime" },
};
/** What the hold takes: two homes of huts, the quarry, the oven, the flag, food for the first people. */
export const KIT: Stack[] = [["wood", 80], ["stone", 30], ["fiber", 24], ["brick", 20], ["iron_ingot", 20], ["hull", 5], ["ration", 20]].map(([id, n]) => ({ id: String(id), n: Number(n) }));

/** Océane: iron only for the kiln, and the sand of its glass. */
export const kitOf = (planet: string): Stack[] => planet === "oceane" ? [...KIT.map((x) => x.id === "iron_ingot" ? { ...x, n: 10 } : x), { id: "sand", n: 10 }] : KIT;

export interface Colony {
  result: string;
  /** Minutes at home after the launch, then on the planet until each goal. */
  home: number;
  goals: Record<string, number>;
  people: number;
  player: Player;
}

const minutes = (seconds: number) => Math.round(seconds / 6) / 10;

/** At home, until the hold and the tank can be filled (ten minutes at least). */
export function pack(p: Player, brain: Brain, most: number, kit: Stack[]): string {
  const all = [...kit, { id: p.rules.travel!.item, n: p.rules.travel!.fuel }], start = p.s.time;
  const lack = () => all.find((c) => p.stored(c.id) < c.n);
  while (lack() || p.s.time - start < 600) {
    if (p.s.time - start > most * 60) return `the hold still lacks ${all.filter((c) => p.stored(c.id) < c.n).map((c) => `${c.id} ${p.stored(c.id)}/${c.n}`).join(", ")}`;
    const before = p.s.time;
    brain.step();
    if (p.s.time === before) p.wait(1);
    if (!p.role("relay").length || all.some((c) => p.held(c.id))) p.empty();
  }
  return "";
}

export function colony(rules: Rules, home: Player, brain: Brain, worldOf: (rules: Rules, map: string) => RobotWorld, most = 60, planet = "lune", packed: (home: Player) => void = () => {}): Colony {
  const start = home.s.time, out: Colony = { result: pack(home, brain, most, kitOf(planet)), home: 0, goals: {}, people: 0, player: home };
  out.home = minutes(home.s.time - start);
  if (out.result) return out;
  home.empty();
  packed(home);
  const left = home.send({ type: "travel", planet, cargo: kitOf(planet) }).find((e) => e.type === "refused");
  if (left) return { ...out, result: `travel refused: ${JSON.stringify(left)}` };

  const here = rulesOn(rules, planet), own = OWN[planet], p = out.player = new Player(here, worldOf(here, rules.planets!.find((x) => x.id === planet)!.map));
  p.s = home.s;
  const at = p.s.home ?? { x: 0, y: 0 };
  p.pos = { x: at.x, y: at.y + 1 };
  p.land.camp = { x: at.x + 2, y: at.y + 2 };
  // the first street, from the pad to the reserve of the landing
  p.send({ type: "path", tiles: [{ x: at.x + 2, y: at.y }, { x: at.x + 3, y: at.y }], on: true });
  const src = p.land.source(own.ore);
  if (!src) return { ...out, result: `no ${own.ore} near the landing` };
  const wishes = ["campfire", own.oven, "grow_home1", own.post, "grow_home1"]; // the oven first: a home keeps room round it
  const done = () => !!p.s.flag && here.objectives.filter((o) => o.planet === planet && o.when.type !== "flags").every((o) => p.s.done.includes(o.id));
  while (!done()) {
    if (p.s.flag && !out.goals.flag) out.goals.flag = minutes(p.s.time), wishes.push("grow_home1");
    if (p.s.time > most * 60) return { ...out, people: p.s.citizens.length, result: `stuck on ${planet}: ${wishes[0] ?? "flag"}, ${p.s.citizens.length} people, ${own.made} ${p.have(own.made)}` };
    const before = p.s.time;
    live(p, wishes, src, planet);
    if (p.s.time === before) p.wait(2);
    for (const id of p.s.done) if (id.endsWith(`_${planet}`)) out.goals[id] ??= minutes(p.s.time);
  }
  return { ...out, people: p.s.citizens.length, result: `flag on ${planet}` };
}

/** One thing to do on the planet. */
function live(p: Player, wishes: string[], src: { x: number; y: number }, planet: string) {
  const { ore, oven: ovenId, made } = OWN[planet], flag = `flag_${planet}`;
  const site = p.s.placed.find((q) => !q.built);
  if (site) return p.work(site.id);
  // the units a home has ordered
  const home = p.s.placed.find((q) => { const m = growMissing(p.rules, q, q.input); return m.length > 0 && !p.lacks(m); });
  if (home) return p.supplyGrow(home);
  if (wishes.length) {
    const def = p.def(wishes[0]);
    if (!p.lacks(p.cost(def)) && p.raise(def.id, def.extractor ? src : undefined, !!def.extractor)) wishes.shift();
    return;
  }
  if (p.s.flag) return p.wait(5);
  if (p.s.done.includes(`l_${planet}`) && !p.lacks(p.cost(p.def(flag)))) return void p.raise(flag);
  // no carrier here: the player digs, feeds the oven and empties it
  const oven = p.all(ovenId)[0], room = p.def(ovenId).workshop!.inCap - Player.in(oven.input, ore);
  if (Player.in(oven.store, made) >= 10) return p.take(made, p.held(made) + 20, [oven]);
  if (room < 8) return p.wait(5);
  p.take(ore, room, p.depots(src, 40));
  if (p.held(ore) < room) p.pick(ore, room - p.held(ore), src);
  if (!p.held(ore)) return p.wait(5);
  p.walkTo(oven, 2);
  p.send({ type: "deposit", id: oven.id, item: ore, n: Math.min(room, p.held(ore)) });
}
