/** A small game for the tests of the growing buildings: real rules, and the real generator answers `growReady`. */
import { readGameText } from "../../../server/rules/gameRules.ts";
import { normalizeConfig } from "../../generator/building/config/normalize.ts";
import { grow } from "../../generator/building/grow/grow.ts";
import { BUILDINGS } from "../../generator/building/tests/buildings.ts";
import { growMissing } from "../growing/pay.ts";
import { roomContext } from "../quarters/room.ts";
import { growSize } from "../sites/upgrade.ts";
import type { GrowAsk } from "../growing/types.ts";
import { checkRules } from "../rules.ts";
import { newGame, reduce } from "../state.ts";
import type { Action, GameState, Point, WorldView } from "../types.ts";
import { growsOf } from "../growing/lookup.ts";
import { growRoom } from "../growing/room.ts";

export const { rules, problems } = checkRules(JSON.parse(await readGameText()));
export const def = (id: string) => rules.builds.find((b) => b.id === id)!;
const view: WorldView = { near: () => [] };

/** What may come next in the quarter `p`, judged as the game judges it: courts, `asks`, branches, `most`. */
export const roomOf = (s: GameState, of: typeof rules, p: GameState["placed"][number]) =>
  growRoom(growsOf(of, p)!, p.grow!.done, [], s.unlocks, growSize(s, of, p)!.max, roomContext(s, of, p));

/** What a player orders to have `kind`: the courts that give it a place, a block it asks for, then itself. */
export function wayTo(s: GameState, of: typeof rules, p: GameState["placed"][number], kind: string, seen = new Set<string>()): string | undefined {
  const room = roomOf(s, of, p), at = room.kinds.find((k) => k.id === kind)!, g = growsOf(of, p)!, def = g.kinds.find((k) => k.id === kind)!;
  if (at.can || seen.has(kind)) return at.can ? kind : undefined;
  seen.add(kind);
  const before = at.why === "places" ? g.kinds.filter((k) => k.role === "court").map((k) => k.id)
    : at.why === "asks" ? def.asks! : at.why === "branch_key" ? g.kinds.filter((k) => k.opens === "branch").map((k) => k.id) : [];
  for (const id of before) {
    const next = wayTo(s, of, p, id, seen);
    if (next) return next;
  }
}

/** `of`: other rules than the game's own (the old houses, oldHouses.ts). */
export function game(age: number, of = rules) {
  let s: GameState = newGame(of, { seed: 7, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });
  Object.assign(s, { age, calm: true, unlocks: of.unlocks.filter((u) => (u.age ?? 1) <= age).map((u) => u.id), placed: [], paths: {} });
  const asks: { id: number; ask: GrowAsk }[] = [], events: string[] = [];
  const act = (a: Action) => {
    const r = reduce(s, a, of, view);
    s = r.state;
    for (const e of r.events) {
      events.push(e.type);
      if (e.type === "refused") throw new Error(`${a.type}: ${e.text}`);
      if (e.type === "growReady") asks.push(e);
    }
  };
  const fill = (n = 200) => void (s.inventory = { size: 400, slots: of.items.filter((i) => !i.tool).map((i) => ({ id: i.id, n })) });
  const step = (dt = 0.25) => {
    act({ type: "tick", dt });
    const e = asks.shift(), g = e && of.builds.find((b) => b.id === s.placed.find((p) => p.id === e.id)!.build)!.grows!;
    if (e) act({ type: "grown", id: e.id, answer: grow(normalizeConfig(structuredClone(BUILDINGS[g!.config])), e.ask) });
  };
  const at = (id: number) => s.placed.find((p) => p.id === id)!;
  const put = (build: string, x: number, y: number, cells: Point[] = [{ x, y }]) => {
    fill();
    act({ type: "move", x: x + 1, y });
    act({ type: "place", build, x, y, r: 0, cells });
    const id = s.placed.at(-1)!.id;
    act({ type: "work", id, dt: 1000 });
    return id;
  };
  const finish = (id: number) => {
    for (let i = 0; i < 900 && (!at(id).grow?.grown.length || at(id).grow!.order); i++) {
      if (at(id).grow?.grown.length) {
        fill();
        for (const st of growMissing(of, at(id), at(id).input)) act({ type: "deposit", id, item: st.id, n: st.n });
      }
      step(1);
      if (!at(id).grow) return;
    }
  };
  const order = (id: number, kind: string) => (act({ type: "growOrder", id, units: [{ kind, n: 1 }] }), finish(id));
  /** `order`, with what the rules ask before (`wayTo`) ordered first. */
  const bring = (id: number, kind: string) => {
    for (let i = 0; i < 12; i++) {
      const next = wayTo(s, of, at(id), kind) ?? kind;
      order(id, next);
      if (next === kind) return;
    }
    throw new Error(`bring ${kind}: still not there`);
  };
  return { get s() { return s; }, act, at, put, step, fill, finish, events, order, bring, room: (id: number) => roomOf(s, of, at(id)) };
}
