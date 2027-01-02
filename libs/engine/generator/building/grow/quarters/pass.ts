/**
 * What of a quarter the player walks over though it is drawn there: flowers, posts, benches, racks, the bare ground of a
 * square. Said by piece in quarters/<name>.json (`pass`; for every quarter in _shared.json): `true`, or the tiles of the
 * piece counted from its corner, row by row (the looks A, B, C of a small thing are 0, 1, 2).
 *
 * For the player alone: those who live there and the carriers keep the ways of game/people/courts.ts. Pure.
 */
import { LOOKS, type Family, type SiteKind } from "./siteKinds.ts";

export type Pass = Readonly<Record<string, true | readonly number[]>>;

const NAME = /^(.+?)(?:Lone(\d*)|([ABC]))$/;

/** Does the player walk over this tile of the family? */
export function passes(family: Pick<Family, "pass"> | undefined, name: string): boolean {
  const m = NAME.exec(name), of = m && family?.pass?.[m[1][0].toLowerCase() + m[1].slice(1)];
  return !!of && (of === true || of.includes(m[3] ? LOOKS.indexOf(m[3]) : Number(m[2])));
}

/** What a file may get wrong: a piece the quarter has not, a tile the piece has not. */
export function checkPass(quarter: string, kinds: Readonly<Record<string, SiteKind>>, pass: Pass = {}): void {
  for (const [id, of] of Object.entries(pass)) {
    const k = kinds[id], n = k?.how === "thing" ? LOOKS.length * k.w * k.d : k ? Math.max(k.w * k.d, LOOKS.length) : 0;
    if (!k || (of !== true && of.some((i) => i >= n))) throw new Error(`quarters/${quarter}.json: pass.${id}`);
  }
}
