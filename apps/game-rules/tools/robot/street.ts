/**
 * What the robot does with its people without work, like a player: groups sent to the villages and towns
 * (settlers.ts), and the shops of the paved street once the town asks a feast (street.ts).
 */
import { tileKey } from "../../../../libs/engine/game/graph.ts";
import { cannotSend, destinations } from "../../../../libs/engine/game/settlers.ts";
import { shopClosed } from "../../../../libs/engine/game/street.ts";
import { paved } from "../../../../libs/engine/game/cityNeeds.ts";
import type { Player } from "./player.ts";

/** The shops it wants, from the age of the great work that asks a feast. */
export const SHOP_BUILDS = ["cafetables", "kiosk", "postercolumn"];
export const SHOP_AGE = 7;

/** Seconds of game between two looks. */
const EVERY = 10;
const next = new WeakMap<Player, number>();

export function idlePeople(p: Player, alone = false) {
  if (p.s.time < (next.get(p) ?? 0)) return;
  next.set(p, p.s.time + EVERY);
  // the shops are paved in both cases: keeping everybody at the camp must not keep the street unpaved
  if (!alone) for (const d of destinations(p.s, p.rules)) if (!cannotSend(p.s, p.rules, d.id)) p.send({ type: "sendPeople", id: d.id });
  for (const shop of p.s.placed.filter((q) => q.built && SHOP_BUILDS.includes(q.build) && shopClosed(p.s, q) && !paved(p.s, q))) {
    // the street beside it is paved, one tile is enough
    const tile = shop.cells.flatMap((c) => [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([dx, dy]) => ({ x: c.x + dx, y: c.y + dy }))).find((t) => p.s.paths[tileKey(t.x, t.y)]);
    if (!tile) continue;
    const kind = p.rules.settings.pathKinds.stone;
    if (kind?.item && !p.held(kind.item)) p.fetch(kind.item, kind.n ?? 1);
    p.send({ type: "path", tiles: [tile], on: true, kind: "stone" });
  }
}
