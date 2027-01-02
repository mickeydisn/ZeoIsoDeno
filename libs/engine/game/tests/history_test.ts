/** The history kept in the state (history/): samples and grouping, the log of the player and of a mayor, the save, no effect on the game. */
import { assert, assertEquals } from "@std/assert";
import { seriesOf } from "../history/read.ts";
import { grouped } from "../history/sample.ts";
import { parse, serialize } from "../saves/save.ts";
import { reduce } from "../state.ts";
import type { Action, GameState, Rules } from "../types.ts";
import { arbreRules, harness } from "./arbre.ts";
import { FIBRE, plants } from "./hameau.ts";

const R = arbreRules(), H = harness(R), FOREST = plants("VoxTree", "vox_tree_oak", 80);
const OFF: Rules = { ...R, settings: { ...R.settings, history: { step: 0, fine: 0, group: 1 } } };

function camp() {
  const h = H.hamlet([["pile", "woodpile", 20], ["poste", "gatherer", 16, FOREST], ["fibres", "fibrepicker", 24, FIBRE], ["charpentier", "carpenter", 6], ["relais", "relay", 10]], { wood: 40, rope: 10 });
  delete h.s.history;
  return h;
}

function play(s: GameState, rules: Rules, actions: Action[], seconds: number): GameState {
  for (const a of actions) s = reduce(s, a, rules, FOREST).state;
  for (let i = 0; i < seconds; i++) s = reduce(s, { type: "tick", dt: 1 }, rules, FOREST).state;
  return s;
}

const without = ({ history: _, ...s }: GameState) => s;

Deno.test("historique : la même partie avec et sans, des relevés justes, le journal du joueur et du maire, la sauvegarde", () => {
  const h = camp();
  const actions: Action[] = [
    { type: "configure", id: h.id.poste, set: { priority: 2 } },
    { type: "configure", id: h.id.poste, set: { priority: 2 } },
    { type: "craft", recipe: "rope", n: 2, who: "mayor" },
    { type: "configure", id: 9999, set: { crew: 1 } }, // refused: not kept
  ];
  const s = play(h.s, R, actions, 600);
  assertEquals(without(s), without(play(h.s, OFF, actions, 600)));
  const kept = s.history!;
  assertEquals(kept.log.map(([, who, type, what, n]) => [who, type, what, n]), [[0, "configure", "gatherer priority:2", 2], [1, "craft", "rope", 2]]);
  assertEquals(kept.t.length, 10);
  const wood = seriesOf(kept, "wood");
  assertEquals(wood.reduce((n, p) => n + p.made, 0), s.stats.produced.wood - (h.s.stats.produced.wood ?? 0));
  assert(Object.values(kept.res).some((l) => l.at(-2)! > 0));

  // old samples made one: flows added, the last stock kept
  const thin = grouped(kept, 120, 300), after = seriesOf(thin, "wood");
  assert(thin.t.length < kept.t.length);
  assertEquals(after.reduce((n, p) => n + p.made, 0), wood.reduce((n, p) => n + p.made, 0));
  assertEquals(after.at(-1)!.stock, wood.at(-1)!.stock);
  assertEquals(thin.town.length, thin.t.length * 6);

  const back = parse(serialize(s)).state!;
  assertEquals(back.history, kept);
  assertEquals(play(back, R, [], 60).history!.t.length, 11);
  // an older save starts its own
  const old = parse(serialize(without(s))).state!;
  assertEquals(old.history, undefined);
  assertEquals(play(old, R, [], 1).history!.from, old.time);
});
