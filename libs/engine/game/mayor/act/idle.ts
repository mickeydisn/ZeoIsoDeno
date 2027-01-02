/**
 * What the mayor does with its people without work, like a player: groups sent to the villages and towns
 * (settlers.ts), and the shops of the paved street once the town asks a feast (street.ts).
 */
import { tileKey } from "../../roads/graph.ts";
import { cannotSend, destinations } from "../../towns/settlers.ts";
import { shopClosed } from "../../roads/street.ts";
import { paved } from "../../towns/cityNeeds.ts";
import type { Hands } from "./hands.ts";
import type { Steps } from "./steps.ts";
import { HABITS } from "../know/habits.ts";

/** The shops it wants, once a great work asks a feast. */
export const SHOP_BUILDS = ["cafetables", "kiosk", "postercolumn"];

const next = new WeakMap<Hands, number>();

export function* idlePeople(p: Hands, alone = false): Steps {
  if (p.s.time < (next.get(p) ?? 0)) return;
  next.set(p, p.s.time + HABITS.every.idle);
  // the shops are paved in both cases: keeping everybody at the camp must not keep the street unpaved
  if (!alone) for (const d of destinations(p.s, p.rules)) if (!cannotSend(p.s, p.rules, d.id)) {
    // (one group at a time: the next look says whether there are still too many)
    p.send({ type: "sendPeople", id: d.id });
    break;
  }
  for (const shop of p.s.placed.filter((q) => q.built && SHOP_BUILDS.includes(q.build) && shopClosed(p.s, q) && !paved(p.s, q))) {
    // the street beside it is paved, one tile is enough
    const tile = shop.cells.flatMap((c) => [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([dx, dy]) => ({ x: c.x + dx, y: c.y + dy }))).find((t) => p.s.paths[tileKey(t.x, t.y)]);
    if (!tile) continue;
    const kind = p.rules.settings.pathKinds.stone;
    if (kind?.item && !p.held(kind.item)) yield* p.fetch(kind.item, kind.n ?? 1);
    p.send({ type: "path", tiles: [tile], on: true, kind: "stone" });
  }
}
