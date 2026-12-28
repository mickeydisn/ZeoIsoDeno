/** The robot and the power: where a machine stands, the next generator, the line of poles. */
import type { Placed, Point } from "../../../../libs/engine/game/types.ts";
import type { Brain } from "./brain.ts";
import { centerOf, tileKey } from "../../../../libs/engine/game/graph.ts";
import { isBelt } from "../../../../libs/engine/game/roads.ts";
import { STEAM_RADIUS } from "../../../../libs/engine/game/power.ts";
import { dist, type Player } from "./player.ts";
import { type Act, chain, waysTo } from "./quarters.ts";

/** Where the next pole goes: by the power plant, then step by step along a straight line to a machine without power. */
export function wire(p: Player, plant: Placed, users: Placed[]): (Point & { to?: Point }) | null {
  const r = p.def("pole").pole!.radius - 0.5, line = p.all("pole").filter((x) => dist(x, plant) < r), rest = p.all("pole").filter((x) => !line.includes(x));
  if (!line.length) return { x: plant.x, y: plant.y };
  for (let i = 0; i < line.length; i++) for (const x of [...rest]) if (dist(x, line[i]) <= r * 2) line.push(...rest.splice(rest.indexOf(x), 1));
  const dark = users.find((q) => !line.some((x) => dist(x, q) < r));
  if (!dark) return null;
  const last = line.sort((a, b) => dist(a, dark) - dist(b, dark))[0];
  return { x: last.x, y: last.y, to: { x: dark.x, y: dark.y } };
}

/** Engines of their own put beside one quarter, at most. */
const BESIDE = 3;

/** The tiles of path the steam of `q` goes along, the nearest first: `steps` at most. */
function pipes(p: Player, q: Placed, steps: number): Point[] {
  const seen = new Set<string>(), out: Point[] = [];
  const grow = (from: Point) => {
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const t = { x: from.x + dx, y: from.y + dy }, k = tileKey(t.x, t.y);
        if (!seen.has(k) && p.s.paths[k] && !isBelt(p.s.paths[k])) seen.add(k), out.push(t);
      }
    }
  };
  q.cells.forEach(grow);
  for (let step = 1, i = 0; step <= steps; step++) for (const end = out.length; i < end; i++) grow(out[i]);
  return out;
}

/** Does the steam of this engine, which stands alone, come to the quarter? */
function warms(p: Player, engine: Placed, quarter: Placed): boolean {
  const own = new Set(quarter.cells.flatMap((c) => [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => tileKey(c.x + dx, c.y + dy)))));
  return pipes(p, engine, STEAM_RADIUS).some((t) => own.has(tileKey(t.x, t.y)));
}

/** What the grids lack: an engine in the quarter that has the machines, a power plant, the next pole. */
export function* power(p: Player, b: Brain): Generator<Act | null> {
  const n = (q: Placed) => q.part?.n ?? 1, host = (q: Placed) => q.part?.of ?? q.id;
  const users = p.s.placed.filter((q) => p.def(q.build).power?.needs && !q.conf?.off && !p.land.isOutpost(q));
  // steam: each quarter has its own engines
  const steam = users.filter((q) => p.def(q.build).power!.grid === "steam");
  for (const id of new Set(steam.map(host))) {
    const asks = steam.filter((q) => host(q) === id).reduce((k, q) => k + p.def(q.build).power!.needs! * Math.min(2, n(q)), 0);
    const quarter = p.s.placed.find((q) => q.id === id)!, engine = p.def("steamengine"), alone = p.all("steamengine").filter((q) => !q.part && dist(q, centerOf(quarter)) < 45);
    // an engine of its own shares its steam by the path, twelve steps away at most
    const gives = p.s.placed.filter((q) => host(q) === id || (alone.includes(q) && (!q.built || warms(p, q, quarter)))).reduce((k, q) => k + (p.def(q.build).power?.gives ?? 0) * n(q), 0);
    const way = waysTo(p.rules, p.def("steamengine")).filter((w) => w.grow.id === quarter.build);
    if (gives >= asks) continue;
    // the first path that leaves the land kept for the quarter
    const line = pipes(p, quarter, 6), at = line.find((t) => !p.land.kept(t)) ?? line.at(-1) ?? centerOf(quarter);
    // a quarter that is full takes no engine room: the engine stands beside it
    yield p.quarters.within(quarter, way.map((w) => w.kind.id)) ?? (b.open("steamengine") && alone.length < BESIDE ? { do: "pay", what: `steamengine ${id}`, cost: p.cost(engine), run: () => p.raise("steamengine", at) } : null);
  }
  const electric = users.filter((q) => p.def(q.build).power!.grid === "electric"), plant = p.def("powerplant");
  const asks = electric.reduce((k, q) => k + p.def(q.build).power!.needs! * n(q), 0), plants = p.all("powerplant");
  if (electric.length && b.open("powerplant") && plants.length * plant.power!.gives! < asks) yield { do: "pay", what: "powerplant", cost: p.cost(plant), run: () => p.raise("powerplant") };
  const gates = b.open("pole") ? [] : chain(p, "poteaux");
  if (gates?.length && electric.length) yield { do: "study", gates };
  if (!b.open("pole") || !plants[0] || !electric.length) return;
  // the reach is counted from the middle of a building, and from any tile of a quarter
  const mid = (q: Placed) => ({ ...q, x: q.cells.reduce((k, c) => k + c.x, 0) / q.cells.length, y: q.cells.reduce((k, c) => k + c.y, 0) / q.cells.length });
  const near = (q: Placed) => {
    const at = p.s.placed.find((x) => x.id === host(q)) ?? q, from = mid(plants[0]);
    return q.part ? { ...q, ...[...at.cells].sort((c, d) => dist(c, from) - dist(d, from))[0] } : mid(q);
  };
  for (const g of [...new Map(electric.map((q) => [host(q), q])).values()]) {
    const at = wire(p, mid(plants[0]), [near(g)]);
    if (at) yield { do: "pay", what: `pole ${host(g)}`, cost: p.cost(p.def("pole")), run: () => p.raise("pole", { x: at.x, y: at.y }, false, at.to) };
  }
}
