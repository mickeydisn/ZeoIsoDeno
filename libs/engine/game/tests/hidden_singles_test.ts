/** The single buildings had only inside a composed one: the start of a new game, with the real rules and nothing given. */
import { assert, assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { normalizeConfig } from "../../generator/building/config/normalize.ts";
import { grow } from "../../generator/building/grow/grow.ts";
import { BUILDINGS } from "../../generator/building/tests/buildings.ts";
import { growMissing } from "../growing/pay.ts";
import { count } from "../goods/inventory.ts";
import { checkRules } from "../rules.ts";
import { availableBuilds, newGame, reduce } from "../state.ts";
import type { GrowAsk } from "../growing/types.ts";
import type { Action, GameState } from "../types.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));

Deno.test("a new game goes on: hand picking, the flat stone, the vial, the harvest camp, its woodcutters", () => {
  let s: GameState = newGame(rules, { seed: 2, start: { x: 0, y: 0 }, arrival: { x: -20, y: 0 } });
  const asks: { id: number; ask: GrowAsk }[] = [];
  const act = (a: Action) => {
    const r = reduce(s, a, rules);
    s = r.state;
    for (const e of r.events) {
      assert(e.type !== "refused", `${a.type}: ${e.type === "refused" ? e.text : ""}`);
      if (e.type === "growReady") asks.push(e);
    }
  };
  const wait = (seconds: number) => {
    for (let i = 0; i < seconds * 2; i++) {
      act({ type: "tick", dt: 0.5 });
      const e = asks.shift();
      if (e) act({ type: "grown", id: e.id, answer: grow(normalizeConfig(structuredClone(BUILDINGS.grow_harvest1)), e.ask) });
    }
  };
  let tile = 0;
  const pick = (item: string, n: number) => {
    const from = rules.harvest.find((h) => h.gives?.id === item)!;
    for (let i = 0; i < 300 && count(s.inventory, item) < n; i++) {
      act({ type: "move", x: ++tile, y: 6 });
      act({ type: "harvest", x: tile, y: 6, sheet: from.sheet ?? "", label: from.label ?? "" });
      wait(3);
    }
    assert(count(s.inventory, item) >= n, item);
  };
  const put = (build: string, x: number) => {
    act({ type: "move", x: x + 1, y: 0 });
    act({ type: "place", build, x, y: 0, r: 0, cells: [{ x, y: 0 }] });
    const id = s.placed.at(-1)!.id;
    act({ type: "work", id, dt: 1000 });
    assert(s.placed.find((p) => p.id === id)!.built, build);
    return id;
  };
  assert(!availableBuilds(s, rules).some((b) => b.id === "gatherer"), "the woodcutters are not put down alone");

  pick("stone", 3);
  put("slab", 0);
  pick("stone", 4);
  pick("fiber", 4);
  act({ type: "move", x: 0, y: 1 });
  act({ type: "craft", recipe: "tablet", n: 4 });
  wait(60);
  act({ type: "research", unlock: "camp_recolte" });
  wait(60);
  assert(s.unlocks.includes("camp_recolte"));

  pick("wood", 8);
  pick("fiber", 6);
  act({ type: "craft", recipe: "rope", n: 2 });
  wait(30);
  const camp = put("grow_harvest1", 20);
  wait(30); // the camp grows its tent first
  act({ type: "growOrder", id: camp, units: [{ kind: "wood", n: 1 }] });
  const at = () => s.placed.find((p) => p.id === camp)!;
  act({ type: "move", x: 21, y: 0 });
  for (const st of growMissing(rules, at(), at().input)) act({ type: "deposit", id: camp, item: st.id, n: st.n });
  wait(120);
  const cutters = s.placed.find((p) => p.part?.of === camp && p.build === "gatherer");
  assert(cutters?.built, JSON.stringify(at().grow));
  assertEquals(cutters.part!.kind, "wood");
});

Deno.test("what is known from the start is in a new game, and is no research to do", () => {
  const s = newGame(rules), start = rules.unlocks.filter((u) => u.start);
  assertEquals(s.unlocks, start.map((u) => u.id));
  for (const u of start) assertEquals([u.cost, u.needs], [[], undefined], u.id);
  const no = reduce(s, { type: "research", unlock: "slab" }, rules).events[0];
  assert(no.type === "refused" && no.reason === "researched");
});
