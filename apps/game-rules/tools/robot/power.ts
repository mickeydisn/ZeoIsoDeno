/** The robot and the power: where a machine stands, the next generator, the line of poles. */
import type { BuildDef, Placed, Point } from "../../../../libs/engine/game/types.ts";
import type { Brain } from "./brain.ts";
import { dist, type Player } from "./player.ts";

/** An electric machine stands near the power plant; a steam one by the steam engine that has the most left to give (the grid reaches 12 steps of path). */
export function gridSpot(p: Player, def: BuildDef): Point | undefined {
  if (!def.power?.needs) return undefined;
  if (def.power.grid === "electric") return p.s.placed.find((q) => p.def(q.build).power?.fuel && p.def(q.build).power!.grid === "electric");
  const steam = p.s.placed.filter((q) => p.def(q.build).power?.grid === "steam");
  const left = (g: Placed) => steam.filter((q) => dist(q, g) < 10).reduce((n, q) => n + (p.def(q.build).power!.gives ?? 0) - (p.def(q.build).power!.needs ?? 0), 0);
  return steam.filter((g) => p.def(g.build).power!.gives).sort((a, b) => left(b) - left(a))[0];
}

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

export function power(p: Player, b: Brain, want: (id: string, at?: Point & { to?: Point }) => void) {
  for (const grid of ["steam", "electric"] as const) {
    const users = p.s.placed.filter((q) => p.def(q.build).power?.needs && p.def(q.build).power!.grid === grid && dist(q, p.land.camp) < 90);
    const gen = p.rules.builds.find((b) => b.power?.gives && !b.power.sun && b.power.grid === grid)!;
    const gives = p.all(gen.id).length * gen.power!.gives!, asks = users.reduce((n, q) => n + (q.conf?.off ? 0 : p.def(q.build).power!.needs!), 0);
    const soon = b.bill.missing.map((id) => p.def(id)).find((d) => d.power?.grid === grid && d.power.needs && b.open(d.id));
    if (b.open(gen.id) && (soon || asks > gives) && gives < asks + (soon?.power!.needs ?? 0)) want(gen.id, p.all(gen.id)[0]);
    // a steam machine out of reach of every engine gets one beside it
    const cold = grid === "steam" && b.open(gen.id) && users.find((q) => q.built && !q.conf?.off && !p.all(gen.id).some((g) => dist(g, q) < 10));
    if (cold) want(gen.id, cold);
    if (grid === "electric" && b.open("pole") && p.all(gen.id)[0]) {
      const mid = (q: Placed) => ({ ...q, x: q.cells.reduce((n, c) => n + c.x, 0) / q.cells.length, y: q.cells.reduce((n, c) => n + c.y, 0) / q.cells.length }); // the reach is counted from the middle
      const at = wire(p, mid(p.all(gen.id)[0]), users.filter((q) => q.built).map(mid));
      if (at) want("pole", at);
    }
  }
}
