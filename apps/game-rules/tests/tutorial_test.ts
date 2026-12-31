/** The tutorial played step by step by the engine: at each step the gesture it asks for is made, and it moves on. */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { guide, STEPS, WALK } from "../../../libs/web/gameUi/messages/tutorial.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame, reduce } from "../../../libs/engine/game/state.ts";
import type { Action, GameState } from "../../../libs/engine/game/types.ts";
import { growMissing } from "../../../libs/engine/game/growing/pay.ts";
import { normalizeConfig } from "../../../libs/engine/generator/building/config/normalize.ts";
import { grow } from "../../../libs/engine/generator/building/grow/grow.ts";
import { BUILDINGS } from "../../../libs/engine/generator/building/tests/buildings.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";

const { rules } = checkRules(JSON.parse(await readGameText()));

for (const difficulty of rules!.difficulties?.map((d) => d.id) ?? ["normal" as const]) {
  Deno.test(`tutorial (${difficulty}): from the capsule to the bridge, never stuck`, () => {
    let s: GameState = newGame(rules!, { seed: 3, start: { x: 0, y: 0 }, arrival: { x: -20, y: 0 }, wreck: true, difficulty });
    let walked = 0, tool: string | null = null, site = 0;
    const seen: string[] = [];
    /** One action; a refusal is kept to tell why the game stuck. */
    let why = "";
    const act = (a: Action) => {
      const r = reduce(s, a, rules!);
      s = r.state;
      for (const e of r.events) if (e.type === "refused") why = `${a.type}: ${e.text}`;
    };
    // a composed building grows with the real generator
    const wait = (seconds: number) => {
      for (let i = 0; i < seconds * 2; i++) {
        const r = reduce(s, { type: "tick", dt: 0.5 } as Action, rules!);
        s = r.state;
        for (const e of r.events) {
          if (e.type !== "growReady") continue;
          const config = rules!.builds.find((b) => b.id === s.placed.find((p) => p.id === e.id)!.build)!.grows!.config;
          act({ type: "grown", id: e.id, answer: grow(normalizeConfig(structuredClone(BUILDINGS[config])), e.ask) });
        }
      }
    };
    let tree = 0;
    for (let turn = 0; turn < 4000; turn++) {
      const g = guide(s, rules!, walked, tool);
      if (!g) break;
      if (seen.at(-1) !== g.id) seen.push(g.id);
      assert(rules!.texts[g.text], `no text ${g.text}`);
      assert(rules!.texts[g.title], `no text ${g.title}`);
      const at = s.player!;
      if (g.id === "walk") walked++;
      else if (g.text === "tuto_near") {
        const p = s.placed.find((q) => q.id === g.place)!;
        act({ type: "move", x: p.x + 1, y: p.y + 1 });
      } else if (g.text === "tuto_gather" || g.id === "wood" || g.id === "stone") {
        const item = g.needs.find((n) => n.have < n.n)?.id ?? g.item!;
        const source = rules!.harvest.find((h) => h.gives?.id === item)!;
        tree++;
        act({ type: "move", x: tree, y: 3 });
        act({ type: "harvest", x: tree, y: 3, sheet: source.sheet ?? "", label: source.label ?? "" });
        wait(2);
      } else if (g.marks.some((m) => m.startsWith("[data-craft="))) {
        act({ type: "craft", recipe: g.marks.find((m) => m.startsWith("[data-craft="))!.slice(12, -1) });
        wait(8);
      } else if (g.marks.some((m) => m.startsWith("[data-dialog=grow]"))) {
        act({ type: "growOrder", id: g.place!, units: [{ kind: /data-kind=(\w+)/.exec(g.marks[0])![1], n: 1 }] });
      } else if (["tuto_post_where", "tuto_fire_where"].includes(g.text)) {
        const p = s.placed.find((q) => q.id === g.place)!;
        act({ type: "move", x: p.x, y: p.y });
        for (const st of growMissing(rules!, p, p.input)) act({ type: "deposit", id: p.id, item: st.id, n: st.n });
        wait(20);
      } else if (g.text === "tuto_wait" || g.text === "tuto_arriving") wait(10);
      else if (g.marks.some((m) => m.startsWith("[data-build="))) tool = g.marks[0].slice(12, -1);
      else if (g.text.endsWith("_where") && g.id !== "path") {
        const x = 2 + 4 * (site % 4), y = -4 - 4 * Math.floor(site / 4);
        site++;
        act({ type: "move", x, y: y + 2 });
        act({ type: "place", build: tool!, x, y, r: 0, cells: [{ x, y }] });
        tool = null;
      } else if (g.id === "capsule" || g.text === "tuto_site") {
        const p = s.placed.find((q) => q.id === g.place)!;
        act({ type: "move", x: p.x, y: p.y });
        act({ type: "work", id: p.id, dt: 1 });
      } else if (g.id === "path" && tool === "path") {
        act({ type: "path", tiles: Array.from({ length: 40 }, (_, i) => ({ x: i - 4, y: -3 })), on: true });
        for (const p of s.placed) act({ type: "path", tiles: Array.from({ length: 12 }, (_, i) => ({ x: p.x + 1, y: p.y + 1 - i })), on: true });
        tool = null;
        wait(20);
      } else if (g.id === "path") tool = "path";
      else if (g.research) act({ type: "research", unlock: g.research });
      else assert(false, `nothing to do for ${g.id} ${g.text}`);
      assert(turn < 3999, `stuck at ${g.id} ${g.text} ${JSON.stringify(g.needs)} ${why} ${seen}`);
    }
    assertEquals(guide(s, rules!, walked, tool), null, `stuck at ${seen.at(-1)} ${why}`);
    assert(s.unlocks.includes("pont"));
    // "walk" is behind a player who has just walked to the capsule
    assertEquals(seen, STEPS.map((x) => x.id).filter((id) => id !== "walk"));
  });
}

Deno.test("tutorial: the axe made with the capsule's rope leaves the rope step and its quest behind", () => {
  const s = newGame(rules!, { seed: 3, start: { x: 0, y: 0 }, arrival: { x: -20, y: 0 }, wreck: false });
  s.done.push("m_capsule", "m_wood", "m_stone", "m_slab");
  s.stats.crafted.axe = 1;
  s.tools.push("axe");
  const after = reduce(s, { type: "tick", dt: 0.5 } as Action, rules!).state;
  assert(after.done.includes("m_rope") && after.done.includes("m_axe"), after.done.join());
  assert(!["rope", "axe"].includes(guide(after, rules!, 99, null)!.id));
});

// The steps of the guide, their texts, and the first walk (from the iso-game tutorial test, merged here).
const fresh = (over: Partial<GameState> = {}): GameState => ({ ...newGame(rules!), ...over });
const until = (id: string) => STEPS.slice(0, STEPS.findIndex((s) => s.id === id)).flatMap((s) => (s.quest ? [s.quest] : []));
const bag = (items: Record<string, number>) => ({ size: 20, slots: Object.entries(items).map(([id, n]) => ({ id, n })) });

Deno.test("tutorial: every step is a quest of the rules, and every text exists", () => {
  for (const st of STEPS) {
    if (st.quest) assert(rules!.objectives.some((o) => o.id === st.quest), st.quest);
    for (const code of [`tuto_${st.id}`, `tuto_${st.id}_do`, ...(st.build ? [`tuto_${st.id}_where`] : [])]) assert(rules!.texts[code], code);
  }
  for (const code of ["tuto_gather", "tuto_make", "tuto_site", "tuto_wait", "tuto_arriving", "tuto_path_where", "tuto_end", "tuto_end_do", "tuto_leave", "tuto_ok", "tuto_click"]) assert(rules!.texts[code], code);
});

Deno.test("tutorial: walk, then wood, one step at a time", () => {
  assertEquals(guide(fresh(), rules!, 0, null)?.id, "walk");
  const g = guide(fresh(), rules!, WALK, null)!;
  assertEquals([g.id, g.item, g.at, g.of], ["wood", "wood", STEPS.findIndex((s) => s.id === "wood") + 1, STEPS.length]);
});

Deno.test("tutorial: a building goes from gathering to the menu, the place, the site", () => {
  const s = fresh({ done: until("slab") });
  assertEquals([guide(s, rules!, 9, null)!.text, guide(s, rules!, 9, null)!.item], ["tuto_gather", "stone"]);
  const rich = { ...s, inventory: bag(Object.fromEntries(rules!.builds.find((b) => b.id === "slab")!.cost.map((c) => [c.id, c.n]))) };
  assertEquals(guide(rich, rules!, 9, null)!.marks, ["[data-build=slab]"]);
  assertEquals(guide(rich, rules!, 9, "slab")!.text, "tuto_slab_where");
  const placed = [{ id: 7, build: "slab", x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], progress: 0, built: false, store: [], input: [], worker: null, supply: null }];
  assertEquals([guide({ ...s, placed }, rules!, 9, null)!.text, guide({ ...s, placed }, rules!, 9, null)!.place], ["tuto_site", 7]);
});

Deno.test("tutorial: the ropes of the harvest camp are asked by their fibres, then made", () => {
  const s = fresh({ done: until("harvest"), inventory: bag({ wood: 20 }) });
  assertEquals(guide(s, rules!, 9, null)!.item, "fiber");
  const enough = Object.fromEntries(rules!.recipes.find((r) => r.out.id === "rope")!.in.map((x) => [x.id, x.n]));
  assertEquals(guide({ ...s, inventory: bag({ wood: 20, ...enough }) }, rules!, 9, null)!.text, "tuto_make");
});

Deno.test("tutorial: a building that stands is not asked again while its quest waits", () => {
  const placed = [{ id: 7, build: "woodpile", x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null }];
  assertEquals(guide(fresh({ done: until("pile"), placed }), rules!, 9, null)!.id, "vials");
});

Deno.test("tutorial: the woodcutters are asked inside their camp, and once they stand it goes on to the trail", () => {
  const stand = (id: number, build: string, over = {}) => ({ id, build, x: 0, y: 0, r: 0, cells: [{ x: 0, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: 9, ...over });
  const s = fresh({ done: until("post"), inventory: bag({ wood: 9, rope: 9 }), placed: [stand(5, "grow_harvest1")] });
  const g = guide(s, rules!, 9, null)!;
  assertEquals([g.id, g.place, g.marks], ["post", 5, ["[data-dialog=grow] [data-kind=wood]"]]);
  const placed = [stand(5, "grow_harvest1"), stand(6, "gatherer", { part: { of: 5, kind: "wood", n: 1 } })];
  assertEquals(guide({ ...s, placed }, rules!, 9, null)!.id, "path");
});
