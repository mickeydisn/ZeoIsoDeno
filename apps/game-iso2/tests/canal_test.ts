/** The canals on the page: their banks, the water drawn, the high deck in the hand, the tool that digs and fills. */
import { assert, assertEquals } from "@std/assert";
import { planCanal, planFill } from "../../../libs/engine/game/water/canal.ts";
import { gradeLandOf } from "../../../libs/engine/game/land/grade.ts";
import type { Action, GameState, Point, Rules, WorldView } from "../../../libs/engine/game/types.ts";
import { newGame, reduce } from "../../../libs/engine/game/state.ts";
import { R } from "../../../libs/engine/game/tests/hameau.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { History, type LaidLine } from "../../../libs/web/gameUi/paths/undo.ts";
import { WATER } from "../../../libs/engine/asset/isoLife/land/landKinds.ts";
import { SceneLand } from "../../../iso-game/render/scene/ground/land.ts";
import { isoRules } from "../web/js/play/land/isoRules.ts";
import { canalThings } from "../web/js/play/network/canals.ts";
import { liftDecks, underDeck } from "../web/js/play/network/decks.ts";
import { pathThings } from "../web/js/play/network/paths.ts";
import { withRoute } from "../web/js/play/hand/paths.ts";
import { WaysTool } from "../web/js/play/hand/waysTool.ts";

/** The canal and its price are those of the game (the fixture rules of these tests have none). */
const GAME = checkRules(JSON.parse(await readGameText())).rules;
const wetOf = (tiles: string[]) => (x: number, y: number) => tiles.includes(`${x},${y}`);
const labels = (tiles: string[], at: string) => canalThings({ [at]: 0 }, wetOf(tiles)).map((t) => `${t.label!.slice(12)}${t.dir}`).sort();

Deno.test("the banks: straight, bend, end, cross", () => {
  assertEquals(labels(["0,0", "1,0", "-1,0"], "0,0"), ["edgeNW", "edgeSE"]);
  assertEquals(labels(["0,0", "1,0", "0,1"], "0,0"), ["edgeSE", "edgeSW", "inN", "outS"]);
  assertEquals(labels(["0,0", "1,0"], "0,0"), ["edgeNW", "edgeSE", "edgeSW", "outS", "outW"]);
  assertEquals(labels(["0,0", "1,0", "0,1", "-1,0", "0,-1"], "0,0"), ["inE", "inN", "inS", "inW"]);
});

Deno.test("a tile flooded is drawn as water, and dry again", () => {
  const land = new SceneLand({ ask: () => {}, changed: () => {} }), n = 256;
  land.square(0, 0);
  land.receive({ cx: 0, cy: 0, levels: new Float32Array(n), colors: new Uint32Array(n), kinds: new Uint8Array(n), things: [], low: 0, high: 0 });
  land.apply({ wet: [[3, 4, true]] });
  assertEquals([land.kind(3, 4), land.kind(4, 4)], [WATER, 0]);
  land.apply({ wet: [[3, 4, false]] });
  assertEquals(land.kind(3, 4), 0);
});

Deno.test("the hand shows the high deck it will raise", () => {
  const paths = { "0,0": "rail", "1,0": "rail", "2,0": "rail" } as GameState["paths"], s = { paths, bridges: { "1,0": true }, placed: [] } as unknown as GameState;
  const shown = withRoute(s, { good: [], bad: [], wet: [], kind: "rail", erase: false, links: [], on: () => true, decks: [{ x: 1, y: 0, level: 3 }] });
  assert(pathThings(shown, { level: () => 0 }).some((t) => t.label === "bridge_viaduct_rail_up3"));
});

Deno.test("water, boat, deck, train: a boat is sorted behind the deck until its stern is out", () => {
  const decks = { "0,0": 3, "1,0": 3, "2,0": 3 };
  const s = { paths: { "0,0": "rail", "1,0": "rail", "2,0": "rail", "3,0": "rail" }, bridges: { "0,0": true, "1,0": true, "2,0": true }, decks, placed: [] } as unknown as GameState;
  const things = liftDecks(pathThings(s, { level: () => 0 }), decks);
  assertEquals(things.map((t) => t.kind), ["sprite", "sprite", "sprite", "ground"]);
  // depth of the boat at (1, y), sailing to the viewer, against the deck tile (1, 0); a car stands on it at its own depth
  const deck = 1 + (things[1] as { behind: number }).behind, boat = (y: number) => 1 + y + underDeck(decks, 1, y);
  for (const y of [3, 2, 1, 0, -1, -1.5]) assert(boat(y) > deck, `under at ${y}`);
  assert(boat(-3) < deck, "out in front of it");
  assert(deck > 1 + 1.5, "the car, half its length on each side, is over the deck");
});

Deno.test("the tool: digs what it showed, says why not, fills, and Ctrl Z gives the ground back", () => {
  const rules: Rules = isoRules({ ...R, settings: { ...R.settings, isoGame: GAME.settings.isoGame } }), river = { level: () => 0, water: (x: number) => x < 0 };
  const landOf = (s: Pick<GameState, "paths" | "placed">) => ({ ...gradeLandOf(s, river), town: () => false, rock: () => false });
  const view: WorldView = { canal: (tiles, s, on) => on ? planCanal(tiles, s, landOf(s)) : planFill(tiles, s, landOf) };
  const state = newGame(R);
  Object.assign(state, { age: 3, player: null });
  state.inventory.slots = [{ id: "stone", n: 20 }];
  const session = { state, dispatch(a: Action) {
    const r = reduce(this.state, a, rules, view);
    this.state = r.state;
    return r.events;
  } };
  const routes: { bad: Point[]; wet: Point[] }[] = [], tips: string[] = [], laid: LaidLine[] = [];
  const scene = { draw: { route: (r: never) => r && routes.push(r), squares: () => {} } };
  const hud = { tip: (t: { hint: string } | null) => t && tips.push(t.hint), message: () => {} };
  const tool = new WaysTool(scene as never, { unlock: "", widen: (l: Point[]) => l, picker: { width: 1, grow: { on: true, set: () => {} }, show: () => {} } } as never);
  tool.canal = true, tool.view = view, tool.onLaid = (l) => laid.push(l);
  const drag = (button: number, from: Point, to: Point) => {
    tool.start(button, from);
    tool.update(rules, session as never, hud as never, to, 0, 0);
    tool.end(rules, session as never, hud as never);
  };
  drag(0, { x: 3, y: 0 }, { x: 6, y: 0 });
  assertEquals([routes.at(-1)!.bad.length, session.state.canals], [4, undefined]);
  assert(tips.at(-1)!.startsWith("Un canal part de l'eau"));
  drag(0, { x: 0, y: 0 }, { x: 4, y: 0 });
  assertEquals([routes.at(-1)!.wet.length, Object.keys(session.state.canals!).length, session.state.inventory.slots[0]?.n], [5, 5, 10]);
  const history = new History((a) => session.dispatch(a));
  history.record({ kind: "made", pieces: [], line: laid[0] });
  history.undo();
  assertEquals(session.state.canals, {});
  history.redo();
  assertEquals(Object.keys(session.state.canals!).length, 5);
  drag(2, { x: 2, y: 0 }, { x: 4, y: 0 });
  assertEquals(Object.keys(session.state.canals!), ["0,0", "1,0"]);
  // not enough stone: said before the button is let go, and nothing is dug
  session.state.inventory.slots = [];
  drag(0, { x: 2, y: 0 }, { x: 4, y: 0 });
  assert(/Pas assez/.test(tips.at(-1)!), tips.at(-1));
});
