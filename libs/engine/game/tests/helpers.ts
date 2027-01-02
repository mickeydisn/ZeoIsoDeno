/**
 * Helpers of the rules tests: the fixture rules, a quick way to play actions, and a small
 * camp (hut, post, depot, a path) to test the citizens.
 * The tests read their own fixture (tests/fixtures/rules.json), never the real config (rule R1).
 */
import { add } from "../goods/inventory.ts";
import { checkRules } from "../rules.ts";
import { newGame, reduce } from "../state.ts";
import type { Action, GameEvent, GameState, Point, WorldView } from "../types.ts";

export const rules = checkRules(JSON.parse(Deno.readTextFileSync(new URL("./fixtures/rules.json", import.meta.url)))).rules;

export const game = (seed = 7): GameState => newGame(rules, { seed, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } });

/** The state with more things in the bag (a test shortcut: no action does this). */
export function give(s: GameState, items: Record<string, number>): GameState {
  const out = structuredClone(s);
  for (const [id, n] of Object.entries(items)) {
    let r = add(out.inventory, rules.items, id, n);
    if (r.left > 0) { // a test shortcut: the bag grows instead of losing things
      out.inventory.size += Math.ceil(r.left / 20);
      r = add(out.inventory, rules.items, id, n);
    }
    out.inventory = r.inv;
  }
  return out;
}

export interface Played {
  state: GameState;
  events: GameEvent[];
}

/** Plays one action. */
export const act = (s: GameState, a: Action, view?: WorldView): Played => reduce(s, a, rules, view);

/** Plays several actions in order; the events of all are kept. */
export function run(s: GameState, actions: Action[], view?: WorldView): Played {
  const events: GameEvent[] = [];
  for (const a of actions) {
    const r = reduce(s, a, rules, view);
    s = r.state;
    events.push(...r.events);
  }
  return { state: s, events };
}

/** Lets `seconds` of game time pass, in small ticks. */
export function pass(s: GameState, seconds: number, step = 0.25): Played {
  const events: GameEvent[] = [];
  for (let t = 0; t < seconds - 1e-9; t += step) {
    const r = reduce(s, { type: "tick", dt: Math.min(step, seconds - t) }, rules);
    s = r.state;
    events.push(...r.events);
  }
  return { state: s, events };
}

/** The text of the refusal in `events`, or undefined. */
export const refused = (events: GameEvent[]) => events.find((e) => e.type === "refused") as Extract<GameEvent, { type: "refused" }> | undefined;

/** Places and builds at once, as a player standing next to the site (the bag must hold the cost). Returns the id of the new building. */
export function buildAt(s: GameState, build: string, x: number, y: number): { state: GameState; id: number } {
  const player = s.player;
  const near = act(s, { type: "move", x: x + 1, y }).state;
  const p = act(near, { type: "place", build, x, y, r: 0, cells: [{ x, y }] });
  const placed = p.events.find((e) => e.type === "placed");
  if (!placed || placed.type !== "placed") throw new Error(`place ${build}: ${refused(p.events)?.text ?? "refused"}`);
  const w = act(p.state, { type: "work", id: placed.id, dt: 100 });
  if (!w.events.some((e) => e.type === "built")) throw new Error(`work ${build}: ${refused(w.events)?.text ?? "not built"}`);
  return { state: { ...w.state, player }, id: placed.id };
}

/**
 * A small camp, all built: a hut at (0,0), a post at (4,0), a woodpile at (2,2), and path tiles
 * (1,0) (2,0) (3,0) (2,1) joining them. `path: false` leaves the path out. A fire so citizens come.
 */
export function camp(opts: { path?: boolean; view?: WorldView } = {}): { state: GameState; hut: number; post: number; pile: number } {
  let s = give(game(), { wood: 100, stone: 50, fiber: 50, rope: 10 });
  const hut = buildAt(s, "hut", 0, 0);
  const fire = buildAt(hut.state, "campfire", -2, 3);
  const post = buildAt(fire.state, "gatherer", 4, 0);
  const pile = buildAt(post.state, "woodpile", 2, 2);
  s = pile.state;
  if (opts.path !== false) s = act(s, { type: "path", tiles: pathTiles(), on: true }).state;
  return { state: s, hut: hut.id, post: post.id, pile: pile.id };
}

export const pathTiles = (): Point[] => [{ x: 1, y: 0 }, { x: 2, y: 0 }, { x: 3, y: 0 }, { x: 2, y: 1 }];

/** Plants for a WorldView: `n` trees around (x, y), on a ring of radius 2. */
export function forest(x: number, y: number, n: number): WorldView {
  const trees = Array.from({ length: n }, (_, i) => ({
    x: x + Math.round(Math.cos(i) * 2),
    y: y + Math.round(Math.sin(i) * 2) + 1,
    sheet: "VoxTree",
    label: "vox_tree_oak",
  }));
  return { near: () => trees };
}

/** A hut of an older save, already standing: it is no longer offered, and only lodges the crew of a test. Its id. */
export function oldHut(s: GameState, x: number, y: number): number {
  const id = s.nextId++;
  s.placed = [...s.placed, { id, build: "hut", x, y, r: 0, cells: [{ x, y }], age: 1, progress: 1, built: true, store: [], input: [], worker: null, supply: null }];
  return id;
}
