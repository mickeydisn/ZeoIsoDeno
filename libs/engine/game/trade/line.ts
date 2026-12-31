/** The action `tradeLine`: the line of trains between a station of a storage quarter and the station of an outpost. */
import type { Ctx } from "../ctx.ts";
import { monoAction } from "../mono/actions.ts";
import type { MonoOrder } from "../mono/types.ts";
import { tradeTake } from "./dock.ts";
import type { Why } from "../types.ts";

export function tradeLine(c: Ctx, id: string, from: number): Why | null {
  const def = c.rules.neighbours?.find((v) => v.id === id), mono = c.s.mono;
  if (!c.rules.settings.trade || !c.rules.settings.mono || !def || def.age > c.s.age) return { code: "unknown" };
  const town = mono?.stations.find((x) => x.id === from && x.kind === "station" && x.village === undefined && x.with === undefined);
  const there = mono?.stations.find((x) => x.village === id && x.with === undefined);
  if (!town || !there) return { code: "mono_station_kind" };
  const orders: MonoOrder[] = [
    { station: town.id, take: tradeTake(c, id), drop: true, until: "done" },
    { station: there.id, take: "all", drop: true, until: "done" },
  ];
  const line = mono!.lines.find((l) => l.trade === id);
  if (line) return monoAction(c, { op: "orders", id: line.id, orders });
  const no = monoAction(c, { op: "newLine", name: def.name, orders });
  if (!no) c.s.mono!.lines.at(-1)!.trade = id;
  return no;
}
