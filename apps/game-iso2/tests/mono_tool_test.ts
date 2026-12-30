/** The building tools of the monorail: the tab, its bar, a line drawn and erased, the signals and the refusals. */
import { assert, assertEquals } from "@std/assert";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { MonoTool, nextSignal } from "../../../libs/web/gameUi/play/tools/monoTool.ts";
import { StationPlace } from "../web/js/play/things/stationPlace.ts";
import { monoStrip } from "../web/js/ui/strips/monoStrip.ts";
import { openTabs, TAB_DEFS } from "../web/js/ui/shell/tabs.ts";
import { El, page } from "./stand_in_page.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;
const straight = { h: 0, links: 0b0101 };

/** A game with the monorail open; `track`: tiles of straight line from (1, 0) to (3, 0). */
function game(track = false) {
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  s.unlocks.push(rules.settings.mono!.needs);
  if (track) Object.assign(s, { mono: { track: { "1,0": { ...straight }, "2,0": { ...straight }, "3,0": { ...straight } }, signals: {}, stations: [], trains: [] } });
  return s;
}

/** The tool over `state`: what it asks of the rules and says are written down. */
function hand(state: ReturnType<typeof game>) {
  const sent: any[] = [], tips: any[] = [], laid: unknown[] = [];
  const tool = new MonoTool(() => {}, () => ({ x: 2.9, y: 0.5 }));
  tool.onLaid = (line) => laid.push(line);
  const session = { state, dispatch: (a: unknown) => (sent.push(a), []) } as any;
  const hud = { tip: (t: unknown) => tips.push(t), message() {} } as any;
  const drag = (button: number, from: [number, number], to: [number, number]) => {
    tool.start(button, { x: from[0], y: from[1] });
    tool.update(rules, session, hud, { x: to[0], y: to[1] }, 0, 0);
    tool.end(rules, session, hud);
  };
  return { tool, sent, tips, laid, drag };
}

Deno.test("the tab comes with the research, after the paths", () => {
  const s = game();
  const shown = openTabs(s, rules, false);
  assert(shown.includes("mono"));
  assertEquals(TAB_DEFS.findIndex((t) => t.id === "mono"), TAB_DEFS.findIndex((t) => t.id === "path") + 1);
  s.unlocks = s.unlocks.filter((u) => u !== rules.settings.mono!.needs);
  assert(!openTabs(s, rules, false).includes("mono"));
});

Deno.test("the bar has the levels, the drawing gestures, the signals and the hint", () => {
  page();
  const button = (id: string) => ({ id, icon: "line" as const, label: id, press() {} });
  const shell = { mono: () => ({ on: true, use: "block" as const, level: "auto" as const }), monoWays: () => ["draw", "straight", "erase"].map(button), edits: () => [] };
  const body = monoStrip.body({ s: game(), rules, shell, tool: "path" } as any, () => {}) as unknown as El[];
  const all = body.flatMap((e) => e.all());
  assertEquals(all.map((e) => e.dataset.card ?? e.dataset.hand).filter(Boolean), ["auto", "ground", "high", "draw", "straight", "erase", "block", "path", "remove", "depot", "trains"]);
  assert(all.some((e) => e.textContent.startsWith("Les gares se posent depuis")));
});

Deno.test("a drag lays a track, and it can be undone", () => {
  const h = hand(game());
  h.drag(0, [1, 0], [4, 0]);
  assertEquals([h.sent[0].type, h.sent[0].op, h.sent[0].steps.length], ["mono", "track", 4]);
  assertEquals(h.laid.length, 1);
});

Deno.test("a right drag erases the track under the pointer only", () => {
  const h = hand(game(true));
  h.drag(2, [1, 0], [5, 0]);
  assertEquals(h.sent, [{ type: "mono", op: "erase", tiles: ["1,0", "2,0", "3,0"] }]);
});

Deno.test("a click sets a signal towards the pointer, the next ones turn it: one way, the other, both", () => {
  const h = hand(game(true));
  h.tool.use = "block";
  h.drag(0, [2, 0], [2, 0]);
  assertEquals(h.sent[0].signal, { side: 0, kind: "block" });
  const turned = [nextSignal(straight, h.sent[0].signal, "block", 0)];
  for (let i = 0; i < 2; i++) turned.push(nextSignal(straight, turned[i], "block", 0));
  assertEquals(turned.map((s) => [s.side, !!s.both]), [[2, false], [0, true], [0, false]]);
  assertEquals(nextSignal(straight, turned[1], "path", 0), { side: 0, kind: "path", both: true });
});

Deno.test("a line that cannot go is refused in words", () => {
  const h = hand(game());
  h.drag(0, [0, 0], [400, 0]);
  assertEquals(h.tips.at(-1).hint, "C'est trop loin en une fois.");
  assertEquals(h.sent, []);
});

Deno.test("a drag along the track sets a line of signals, one every 6 tiles, the way of the drag", () => {
  const s = game(true);
  const track = Object.fromEntries(Array.from({ length: 14 }, (_, x) => [`${x},0`, { ...straight }]));
  Object.assign((s as any).mono, { track });
  const h = hand(s);
  h.tool.use = "block";
  h.drag(0, [13, 0], [0, 0]);
  assertEquals([h.sent[0].op, h.sent[0].set.map((x: any) => [x.key, x.signal.side])], ["signals", [["13,0", 2], ["7,0", 2], ["1,0", 2]]]);
});

Deno.test("the depot in hand shows the way out and asks for a depot", () => {
  const place = new StationPlace(), sent: any[] = [];
  place.send = (a) => (sent.push(a), "");
  place.takeDepot();
  place.over = { x: 40, y: 40 };
  const way = place.marks(game(), rules, {}).find((m) => m.id === "mono-way") as any;
  assertEquals(way.tiles, [[41, 40], [42, 40]]);
  const s = game();
  s.placed = [];
  place.put(s, rules, {}, { x: 40, y: 40 });
  assertEquals(sent, [{ type: "mono", op: "depot", x: 39, y: 40, turn: 0 }]);
});
