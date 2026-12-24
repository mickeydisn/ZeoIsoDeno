/** The tutorial played step by step by the engine: at each step the gesture it asks for is made, and it moves on. */
import { assert, assertEquals } from "jsr:@std/assert@1";
import { guide, STEPS } from "../../../libs/web/gameUi/tutorial.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame, reduce } from "../../../libs/engine/game/state.ts";
import type { Action, GameState } from "../../../libs/engine/game/types.ts";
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
    const wait = (seconds: number) => {
      for (let i = 0; i < seconds * 2; i++) s = reduce(s, { type: "tick", dt: 0.5 } as Action, rules!).state;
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
        act({ type: "harvest", x: tree, y: 3, sheet: source.sheet ?? "", label: source.label ?? String(source.match ?? "") });
        wait(2);
      } else if (g.marks.some((m) => m.startsWith("[data-craft="))) {
        act({ type: "craft", recipe: g.marks.find((m) => m.startsWith("[data-craft="))!.slice(12, -1) });
        wait(8);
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
      } else if (g.id === "crew") act({ type: "configure", id: g.place!, set: { crew: 2 } });
      else if (g.id === "path" && tool === "path") {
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
