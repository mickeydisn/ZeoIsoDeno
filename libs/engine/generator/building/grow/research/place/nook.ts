/**
 * A tower of the slim houses (`SiteKind.tower` on a whole building, its hosts by roof): it stands only glued to the wall
 * of a house two tiles wide that stands already, its back to it, its door away. Pure.
 */
import type { SiteKind } from "../../quarters/siteKinds.ts";
import { around, key, type Spot } from "../researchTiles.ts";
import { slimCells } from "../standing/standing.ts";
import { standIn } from "../standing/stand.ts";
import type { Site } from "../site.ts";

/** The tiles of the houses such a tower may be glued to; absent: the kind is no such tower. */
export function hostsOf(site: Site, k: SiteKind): ReadonlySet<string> | undefined {
  if (!k.tower || k.how) return;
  const cells = slimCells(standIn(site).shape.own.filter(site.isSlim));
  return new Set(cells.filter((c) => k.tower![site.KINDS[c.kind].roof!]).map((c) => key(c.x, c.y)));
}
/** Two of its tiles against one of them, on the side opposite its door (`turn`). */
export const gluedTo = (hosts: ReadonlySet<string>, cells: readonly Spot[], turn: number): boolean =>
  cells.filter((p) => hosts.has(around(key(p.x, p.y))[(turn + 2) % 4])).length >= 2;
