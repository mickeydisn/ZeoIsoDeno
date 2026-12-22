/**
 * After the rocket: ten minutes more at home to fill the hold, the flight to the first planet, then
 * its goals (the quarry, the lenses, the second flag). The player's actions only, like the rest.
 */
import { rulesOn } from "../../../../libs/engine/game/planets.ts";
import type { Rules, Stack } from "../../../../libs/engine/game/types.ts";
import type { Brain } from "./brain.ts";
import { Player } from "./player.ts";
import type { RobotWorld } from "./world.ts";

export const PLANET = "lune";
/** What the hold takes: a small camp, the quarry, the oven, the flag, food for the first people. */
export const KIT: Stack[] = [["wood", 80], ["stone", 30], ["fiber", 16], ["brick", 20], ["iron_ingot", 20], ["hull", 5], ["ration", 20]].map(([id, n]) => ({ id: String(id), n: Number(n) }));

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
function pack(p: Player, brain: Brain, most: number): string {
  const all = [...KIT, { id: p.rules.travel!.item, n: p.rules.travel!.fuel }], start = p.s.time;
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

export function colony(rules: Rules, home: Player, brain: Brain, worldOf: (rules: Rules, map: string) => RobotWorld, most = 60): Colony {
  const start = home.s.time, out: Colony = { result: pack(home, brain, most), home: 0, goals: {}, people: 0, player: home };
  out.home = minutes(home.s.time - start);
  if (out.result) return out;
  home.empty();
  const left = home.send({ type: "travel", planet: PLANET, cargo: KIT }).find((e) => e.type === "refused");
  if (left) return { ...out, result: `travel refused: ${JSON.stringify(left)}` };

  const here = rulesOn(rules, PLANET), p = out.player = new Player(here, worldOf(here, rules.planets!.find((x) => x.id === PLANET)!.map));
  p.s = home.s;
  p.pos = { x: 0, y: 1 };
  // the first street, from the pad to the reserve of the landing
  p.send({ type: "path", tiles: [{ x: 2, y: 0 }, { x: 3, y: 0 }], on: true });
  const src = p.land.source("selenite");
  if (!src) return { ...out, result: "no selenite near the landing" };
  const wishes = ["campfire", "hut", "selenite_quarry", "hut", "lens_oven"];
  while (!p.s.flag) {
    if (p.s.time > most * 60) return { ...out, people: p.s.citizens.length, result: `stuck on ${PLANET}: ${wishes[0] ?? "flag"}, ${p.s.citizens.length} people, lenses ${p.have("moon_lens")}` };
    const before = p.s.time;
    live(p, wishes, src);
    if (p.s.time === before) p.wait(2);
    for (const id of p.s.done) if (id.endsWith(`_${PLANET}`)) out.goals[id] ??= minutes(p.s.time);
  }
  return { ...out, people: p.s.citizens.length, result: `second flag on ${PLANET}` };
}

/** One thing to do on the planet. */
function live(p: Player, wishes: string[], src: { x: number; y: number }) {
  const site = p.s.placed.find((q) => !q.built);
  if (site) return p.work(site.id);
  if (wishes.length) {
    const def = p.def(wishes[0]);
    if (!p.lacks(p.cost(def)) && p.raise(def.id, def.extractor ? src : undefined, !!def.extractor)) wishes.shift();
    return;
  }
  if (p.s.done.includes(`l_${PLANET}`) && !p.lacks(p.cost(p.def(`flag_${PLANET}`)))) return void p.raise(`flag_${PLANET}`);
  // no carrier here: the player digs, feeds the oven and empties it
  const oven = p.all("lens_oven")[0], room = p.def("lens_oven").workshop!.inCap - Player.in(oven.input, "selenite");
  if (Player.in(oven.store, "moon_lens") >= 10) return p.take("moon_lens", p.held("moon_lens") + 20, [oven]);
  if (room < 8) return p.wait(5);
  p.take("selenite", room, p.depots(src, 40));
  if (p.held("selenite") < room) p.pick("selenite", room - p.held("selenite"), src);
  if (!p.held("selenite")) return p.wait(5);
  p.walkTo(oven, 2);
  p.send({ type: "deposit", id: oven.id, item: "selenite", n: Math.min(room, p.held("selenite")) });
}
