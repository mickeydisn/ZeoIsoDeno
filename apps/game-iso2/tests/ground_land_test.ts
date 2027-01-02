/** The ground tools on a real map: every one starts from the level the player sees. */
import { assert, assertEquals } from "@std/assert";
import { tileKey } from "../../../libs/engine/game/roads/graph.ts";
import type { GameState, Point } from "../../../libs/engine/game/types.ts";
import { GroundHand } from "../web/js/play/hand/groundHand.ts";
import { parseMapFiles } from "../../../libs/engine/generator/map/conf.ts";
import { GameLand } from "../../../libs/engine/generator/map/land.ts";
import { landConf } from "../../../libs/engine/generator/map/lands/lands.ts";

const folder = (dir: string): Record<string, string> =>
  Object.fromEntries([...Deno.readDirSync(dir)].filter((e) => e.name.endsWith(".json")).map((e) => [e.name.replace(/\.json$/, ""), Deno.readTextFileSync(`${dir}/${e.name}`)]));
const land = new GameLand(landConf(parseMapFiles(folder("iso-config/generator-map/bois-vallee")).conf, "vallee495"), { models: folder("iso-config/asset-voxel-env/models"), sheets: folder("iso-config/asset-voxel-env/sheets") }, { earthworks: true });

const natural = (x: number, y: number) => Math.round(land.naturalAt(x, y));
/** The first place where the map is dry and flat round about. */
const spot: Point = (() => {
  for (let x = 0; x < 400; x += 3) {
    for (let y = 0; y < 400; y += 3) {
      const l = natural(x, y);
      let ok = true;
      for (let dx = -8; dx <= 8 && ok; dx++) for (let dy = -8; dy <= 8 && ok; dy++) ok = !land.wetTile(x + dx, y + dy) && natural(x + dx, y + dy) === l;
      if (ok) return { x, y };
    }
  }
  throw new Error("no flat place");
})();
const base = natural(spot.x, spot.y);
const at = (dx: number, dy = 0): Point => ({ x: spot.x + dx, y: spot.y + dy });
const k = (p: Point) => tileKey(p.x, p.y);

const game = (more: Partial<GameState>): GameState => ({ paths: {}, placed: [], towns: [], ...more }) as unknown as GameState;
/** The level the screen has: what `sync` wrote on the land. */
const shown = (s: GameState, p: Point) => (land.sync(s), Math.round(land.lvlAt(p.x, p.y)));
const plan = (s: GameState, tool: "raise" | "lower" | "flatten" | "smooth", tiles: Point[], level?: number) => (land.sync(s), land.view.ground!(tool, tiles, s, level));
/** The level a flattening started on `p` aims at, as the hand of the page reads it. */
const reference = (s: GameState, p: Point): number => {
  land.sync(s);
  const hand = new GroundHand();
  hand.view = land.view;
  return (hand as unknown as { levelAt(s: GameState, r: unknown, p: Point): number }).levelAt(s, { neighbours: [] }, p);
};

/** A grown building three levels above the map: the ground round it is eased. */
const grown = (more: Partial<GameState> = {}) => game({ placed: [{ id: 1, cells: [at(0)], grow: { level: base + 3, grown: [[0]], closed: [], cuts: 0 } }], ...more } as unknown as Partial<GameState>);

Deno.test("beside a grown building, the tools start from the eased ground, not from what lies under", () => {
  const near = at(1), stale = { [k(near)]: base - 3 };
  const s = grown({ earth: stale });
  const seen = shown(s, near);
  assertEquals(seen, base + 2);
  assertEquals(reference(s, near), seen);
  // raise: one above what is seen, and it stays so once drawn
  const up = plan(s, "raise", [near]).change[0];
  assertEquals([up.from, up.to], [seen, seen + 1]);
  assertEquals(shown({ ...s, earth: { ...s.earth, [k(near)]: up.to } }, near), seen + 1);
  const down = plan(s, "lower", [near]);
  // the building holds its side: it cannot be dug under the slope it keeps
  assertEquals([down.change, down.refused], [[], [near]]);
  // further out the slope leaves room to dig
  const far = at(3), low = plan(s, "lower", [far]).change[0], was = shown(s, far);
  assertEquals(shown({ ...s, earth: { ...s.earth, [k(far)]: low.to } }, far), was - 1);
});

Deno.test("a flattening begun on a path or a building takes its level, not zero", () => {
  const s = game({ paths: { [k(at(0))]: "earth" }, placed: [{ id: 1, cells: [at(3)] }] } as unknown as Partial<GameState>);
  assertEquals([reference(s, at(0)), reference(s, at(3))], [base, base]);
  const graded = game({ paths: { [k(at(0))]: "earth" }, earth: { [k(at(0))]: base + 2 } });
  assertEquals(reference(graded, at(0)), base + 2);
});

Deno.test("on ground left by a path or a building since removed, a brush mixing it with the map's ground", () => {
  const s = game({ earth: { [k(at(0))]: base + 1 } }), tiles = [at(0), at(1)];
  assertEquals(shown(s, at(0)), base + 1);
  assertEquals(plan(s, "raise", tiles).change.map((c) => [c.from, c.to]), [[base + 1, base + 2], [base, base + 1]]);
  assertEquals(plan(s, "lower", tiles).change.map((c) => [c.from, c.to]), [[base + 1, base], [base, base - 1]]);
  assertEquals(plan(s, "flatten", tiles, reference(s, at(0))).change.map((c) => [c.from, c.to]), [[base, base + 1]]);
  assert(plan(s, "smooth", tiles).change.every((c) => c.from === shown(s, { x: c.x, y: c.y })));
});
