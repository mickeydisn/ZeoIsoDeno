import { GameLand } from "@iso-engine/generator/map/land.ts";
import { landConf } from "@iso-engine/generator/map/lands/lands.ts";
import { parseMapFiles } from "@iso-engine/generator/map/conf.ts";
import { assert, assertEquals } from "@std/assert";
import { MayorBody, rounded, seen } from "../../../iso-game/page/mayorBody.ts";
import { joinPart, partsOf } from "../../../iso-game/page/mayorParts.ts";
import { playRules } from "../../../libs/server/play/playRules.ts";
import { generate } from "../../../libs/server/play/generate.ts";
import { realWorld } from "../../../libs/server/play/world.ts";
import { clearedOf } from "../../../libs/engine/world/mayor/world.ts";
import { Thinker } from "../../../libs/engine/game/mayor/think.ts";
import { newGame, reduce } from "../../../libs/engine/game/state.ts";
import type { GameState } from "../../../libs/engine/game/types.ts";

Deno.test("the thread of the mayor: what he rehearses is done in the game with no refusal", async () => {
  const rules = await playRules(), world = realWorld(rules), pos = { x: 0, y: 0 };
  const run = (s: GameState, a: Parameters<typeof reduce>[1]) => {
    const r = reduce(s, a, rules, world.view);
    for (const e of r.events) assert(e.type !== "refused", `${a.type}: ${e.type === "refused" && e.reason}`);
    return r.state;
  };
  let s = newGame(rules, { seed: 3, start: pos, world: "robot", wreck: true });
  s = run(s, { type: "mayor", config: "builder", mode: "auto" });
  const thinker = new Thinker(rules, "builder", () => world, () => world.view, generate);
  let done = 0;
  for (let round = 0; round < 3; round++) {
    // sent in parts, as the page does
    const sent: Record<string, unknown> = {};
    for (const part of partsOf(s)) joinPart(sent, structuredClone(part));
    // the history is not sent: he does not read it
    const { history: _, ...read } = structuredClone(s);
    assertEquals(sent, read as unknown as Record<string, unknown>);
    const { steps, span } = thinker.think(sent as unknown as GameState, round === 0);
    let time = 0;
    const until = (t: number) => {
      for (let dt; (dt = Math.min(1, t - time)) > 1e-9; time += dt) s = run(s, { type: "tick", dt });
    };
    for (const { after, action } of steps) until(after), s = run(s, action);
    until(span);
    done += steps.length;
  }
  assert(done > 5);
});

Deno.test("mayor on foot: stepped 15 times a second, he never jumps, even through short legs", () => {
  const body = new MayorBody();
  body.pace = 6.5;
  body.put({ x: 0, y: 0 });
  body.go([{ x: 0.5, y: 0 }, { x: 1, y: 0.4 }, { x: 8, y: 0.4 }, { x: 8.3, y: 3 }], 0);
  let last = body.at(0), most = 0;
  for (let t = 67; t < 4000; t += 67) {
    body.step(t, 1);
    const p = body.at(t);
    most = Math.max(most, seen(last, p, 0)), last = p;
  }
  assert(most < 0.45, `${most}`);
  assert(!body.walking);
});

Deno.test("mayor on foot: even to the eye along a way, and no side of the map is nearer than another", () => {
  const way = rounded({ x: 0, y: 0 }, [{ x: 6, y: 0 }, { x: 10, y: 4 }, { x: 14, y: 0 }], () => 0), body = new MayorBody();
  assert(way.length > 6);
  const lasts = (to: readonly { x: number; y: number }[], turn: number) => {
    body.put({ x: 0, y: 0 }), body.pace = 5, body.turn = turn;
    body.go(to, 0), body.step(0, 1);
    return body.way!.legs.reduce((n, l) => n + l.ms, 0);
  };
  for (const turn of [0, 1]) {
    const end = lasts(way, turn), speeds: number[] = [];
    for (let t = 20; t < end; t += 20) speeds.push(seen(body.at(t - 20), body.at(t), turn));
    assert(Math.max(...speeds) < Math.min(...speeds) * 1.35, `${Math.min(...speeds)} ${Math.max(...speeds)}`);
  }
  const times = [[6, 6], [6, -6], [-6, 6]].flatMap(([x, y]) => [0, 1].map((turn) => Math.round(lasts([{ x, y }], turn))));
  assert(new Set(times).size === 1, `${times}`);
});

Deno.test("the mayor sees no plant where the camp of the start has cleared the ground", async () => {
  const folder = (dir: string): Record<string, string> =>
    Object.fromEntries([...Deno.readDirSync(new URL(`../../../iso-config/${dir}/`, import.meta.url))].filter((e) => e.name.endsWith(".json")).map((e) => [e.name.replace(/\.json$/, ""), Deno.readTextFileSync(new URL(`../../../iso-config/${dir}/${e.name}`, import.meta.url))]));
  const conf = landConf(parseMapFiles(folder("generator-map/bois-vallee")).conf, "V-BGKABJH3M"), town = JSON.parse(folder("generator-city")["bois-vallee"]);
  const land = new GameLand(conf, { models: folder("asset-voxel-env/models"), sheets: folder("asset-voxel-env/sheets") }, { town });
  assert(land.patch.size > 100);
  const seen = realWorld(await playRules(), 48, undefined, "V-BGKABJH3M").around(0, 0, 40);
  assert(seen.length > 50);
  assertEquals(seen.filter((p) => land.plantAt(p.x, p.y)?.label !== p.label), []);
});

Deno.test("the mayor sees no plant on the ground of a village, and less of them when it grows", async () => {
  const sight = realWorld(await playRules(), 48), wood = sight.of("wood"), [a, b] = wood, key = (p: { x: number; y: number }) => `${p.x},${p.y}`;
  let ground: ReadonlySet<string> = new Set();
  const now = clearedOf(sight, () => ground);
  assert(now.of("wood") === wood);
  ground = new Set([key(a)]);
  assertEquals([now.of("wood").length, now.of("wood") === now.of("wood")], [wood.length - 1, true]);
  ground = new Set([key(a), key(b)]);
  assertEquals([now.of("wood").length, now.around(b.x, b.y, 0)], [wood.length - 2, []]);
});
