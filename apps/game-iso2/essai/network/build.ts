/** The state of the trial, made by the rules: lines laid and graded by the actions, stations, trains, belts, boats. */
import { add } from "../../../../libs/engine/game/inventory.ts";
import { gradeLandOf, gradeLine } from "../../../../libs/engine/game/grade.ts";
import { newGame, reduce } from "../../../../libs/engine/game/state.ts";
import type { Action, GameState, Placed, Point, Rules, WorldView } from "../../../../libs/engine/game/types.ts";
import { natural, water } from "./land.ts";

const run = (x0: number, y0: number, x1: number, y1: number): Point[] => {
  const n = Math.abs(x1 - x0) + Math.abs(y1 - y0);
  return Array.from({ length: n + 1 }, (_, i) => ({ x: x0 + Math.sign(x1 - x0) * i, y: y0 + Math.sign(y1 - y0) * i }));
};
/** A ring of rails, side by side as a player drags them. */
const ring = (x0: number, y0: number, x1: number, y1: number): Point[][] => [run(x0, y0, x1, y0), run(x1, y0 + 1, x1, y1), run(x1 - 1, y1, x0, y1), run(x0, y1 - 1, x0, y0 + 1)];

export const view: WorldView = {
  water: (tiles) => tiles.filter((t) => water(t.x, t.y)),
  navigable: (tiles) => tiles.filter((t) => water(t.x, t.y)),
  grade: (kind, tiles, s) => gradeLine(kind, tiles, gradeLandOf(s, { level: natural, water })),
};

export function buildTrial(rules: Rules): { state: GameState; refused: string[] } {
  let s = newGame(rules, { seed: 7, start: { x: 0, y: 0 }, arrival: { x: -4, y: -20 } });
  const refused: string[] = [];
  const act = (a: Action) => {
    const r = reduce(s, a, rules, view);
    for (const e of r.events) if (e.type === "refused") refused.push(`${a.type}: ${JSON.stringify(e)}`);
    s = r.state;
  };
  // everything that may be asked for a path, a station or a train
  const stock = rules.items.filter((i) => !i.tool).map((i) => i.id);
  const place = (id: number, build: string, cells: Point[], more: Partial<Placed> = {}): Placed =>
    ({ id, build, x: cells[0].x, y: cells[0].y, r: 0, built: true, progress: 0, cells, input: [], store: [], ...more }) as unknown as Placed;
  const store = stock.map((id) => ({ id, n: 5000 }));
  const depot = rules.builds.find((b) => b.id === "warehouse")!.id, arm = rules.builds.find((b) => b.arm)!.id;
  s = {
    ...s,
    age: 9,
    unlocks: rules.unlocks.map((u) => u.id),
    placed: [
      place(900, depot, [{ x: -5, y: 12 }, { x: -5, y: 13 }, { x: -5, y: 14 }], { store: [{ id: "wood", n: 100000 }] }),
      place(901, depot, [{ x: 22, y: 12 }, { x: 22, y: 13 }, { x: 22, y: 14 }]),
      place(902, depot, [{ x: -16, y: 0 }], { store }),
      place(903, "pole", [{ x: -1, y: 1 }]),
      place(904, "pole", [{ x: 3, y: 2 }]),
      place(905, "pole", [{ x: 1, y: 5 }]),
      place(906, arm, [{ x: -3, y: 11 }]),
    ],
    nextId: 1000,
  };
  const costs = Object.values(rules.settings.pathKinds).flatMap((d) => d.item ? [d.item, ...(d.also ?? []).map((a) => a.id)] : []);
  for (const id of new Set([...costs, "wood"])) s.inventory = add({ ...s.inventory, size: s.inventory.size + 100 }, rules.items, id, 2000).inv;
  const lay = (cells: Point[], kind: "rail" | "erail" | "strap" | "stone" | "earth") => act({ type: "path", tiles: cells, on: true, kind });

  for (const side of ring(-18, -4, 18, 8)) lay(side, "rail");
  const small: [number, number, number, number, "rail" | "erail"][] = [[-6, 17, 1, 22, "erail"], [4, 17, 11, 22, "rail"], [14, 17, 21, 22, "rail"], [-6, 26, 1, 31, "rail"], [4, 26, 11, 31, "rail"]];
  for (const [x0, y0, x1, y1, kind] of small) for (const side of ring(x0, y0, x1, y1)) lay(side, kind);
  for (const y of [12, 13, 14]) lay(run(-4, y, 21, y), "strap");
  lay(run(-2, -1, 16, -1), "stone");
  lay(run(-2, 0, 16, 0), "stone");
  lay(run(4, 1, 4, 6), "earth");

  const loops: [Point, Point, number, boolean][] = [
    [{ x: -14, y: -4 }, { x: -14, y: 8 }, 3, false],
    ...small.map(([x0, y0, x1, y1, kind], i): [Point, Point, number, boolean] => [{ x: x0 + 3, y: y0 }, { x: x1 - 3, y: y1 }, i % 2 ? 1 : 0, kind === "erail"]),
  ];
  for (const [a, b, wagons, electric] of loops) {
    act({ type: "rail", op: "station", ...a, name: `Gare ${s.rail?.stations.length ?? 0}` });
    act({ type: "rail", op: "station", ...b, name: `Quai ${s.rail?.stations.length ?? 0}` });
    if (!s.rail) throw new Error(`no station: ${refused.slice(0, 5).join(" | ")}`);
    const stations = s.rail.stations.slice(-2), before = s.rail.trains.length;
    act({ type: "rail", op: "train", station: stations[0].id, wagons, ...(electric ? { electric } : {}) });
    if (s.rail!.trains.length > before) act({ type: "rail", op: "schedule", id: s.rail!.trains.at(-1)!.id, stops: stations.map((st) => ({ station: st.id, until: "time" as const, seconds: 1 })) });
  }
  const cargo = [{ id: "stone", n: 20 }, { id: "wood", n: 14 }, { id: "iron_ore", n: 20 }];
  s.rail!.trains.forEach((t) => (t.cargo = cargo.slice(0, t.wagons)));

  // the river carries two boats between the camp and a port; a cart goes to another village
  const town = (id: number, x: number, y: number) => ({ id, name: "Port", x, y, level: 2, biome: "forest", stock: [], grows: [], acc: 0 });
  s = {
    ...s,
    home: { x: -5, y: -18 },
    towns: [town(1, -5, 24), town(2, -22, 30)] as GameState["towns"],
    links: [{ id: 1, a: 0, b: 1, kind: "boat", item: "wood", back: "stone", acc: 0 }, { id: 2, a: 2, b: 0, kind: "horse", item: "wood", back: "stone", acc: 0 }] as GameState["links"],
  };
  for (let i = 0; i < 120; i++) act({ type: "tick", dt: 0.5 });
  return { state: s, refused };
}
