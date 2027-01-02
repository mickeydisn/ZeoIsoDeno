/**
 * What the carriers are bringing and about to fetch, building by building and item by item, so that two of them do not
 * take the same trip. Counted once for a step of the village, then kept up to date as each carrier moves: a choice
 * never goes through all the carriers again.
 */
import { placedOf } from "../kinds.ts";
import { carriers } from "../conf.ts";
import { takesOf } from "../research/effects.ts";
import type { Ctx } from "../ctx.ts";
import type { Citizen } from "../types.ts";

/** Pieces by building, then by item. */
type Tally = Map<number, Map<string, number>>;

export interface Promised {
  /** For the input of a building. A carrier on its way to load counts for a full load. */
  works: Tally;
  /** In hands on the way to a storage. */
  stores: Tally;
  /** On its way to a storage (in hands, being put down, or about to be fetched for it). */
  into: Tally;
  /** About to be fetched from a storage. */
  out: Tally;
  /** In hands on the way into a storage: it will have more to send. */
  arriving: Tally;
  /** About to be picked up at the output of a workshop, whatever the item (`ANY`). */
  picked: Tally;
  /** What each carrier counts for in these. */
  parts: Map<Citizen, Part[]>;
  /** The one who asks: its own part is taken out until its step ends (`settle`). */
  asking: Citizen | null;
}
const ANY = "", HEAP = "heap";
type Part = [tally: Tally, id: number, item: string, n: number];

function add([tally, id, item, n]: Part, sign: 1 | -1) {
  let items = tally.get(id);
  if (!items) tally.set(id, items = new Map());
  const sum = (items.get(item) ?? 0) + sign * n;
  if (sum) items.set(item, sum);
  else items.delete(item);
}

/** The phases of a trip, of a carrier or of a builder; a trip left by one who does something else brings nothing. */
const ON_TRIP: ReadonlySet<Citizen["phase"]> = new Set(["wait", "toSource", "toWork", "toStore", "handle", "fetch", "haul"]);

/** What this carrier counts for now. */
function partsOf(p: Promised, z: Citizen, load: number): Part[] {
  const { carry } = z, trip = ON_TRIP.has(z.phase) ? z.trip : undefined, out: Part[] = [];
  if (trip && trip.item !== null && !trip.store) out.push([p.works, trip.work, trip.item, carry?.id === trip.item ? carry.n : load]);
  if (trip && trip.source === null && trip.item === null && !carry) out.push([p.picked, trip.work, ANY, load]);
  // on the way to a heap (`ageWork`): its source says its workshop
  if (trip && trip.source === trip.work && trip.item === null && !carry) out.push([p.picked, trip.work, HEAP, load]);
  if (carry) {
    const to = z.phase === "toStore" ? z.depot : z.phase === "handle" ? z.at : null;
    if (to === null || to === undefined) return out;
    if (z.phase === "toStore") out.push([p.stores, to, carry.id, carry.n]);
    out.push([p.into, to, carry.id, carry.n], [p.arriving, to, carry.id, carry.n]);
  } else if (trip && trip.source !== null && trip.item !== null && (z.phase === "toSource" || z.phase === "handle")) {
    out.push([p.out, trip.source, trip.item, load]);
    if (trip.store) out.push([p.into, trip.work, trip.item, load]);
  }
  return out;
}

function takeOut(p: Promised, z: Citizen) {
  for (const part of p.parts.get(z) ?? []) add(part, -1);
  p.parts.delete(z);
}

function putIn(c: Ctx, p: Promised, z: Citizen) {
  const parts = partsOf(p, z, takesOf(c.s, c.rules, z, z.job === null ? undefined : placedOf(c.s, z.job)));
  if (!parts.length) return;
  for (const part of parts) add(part, 1);
  p.parts.set(z, parts);
}

/** What all the others have promised, seen by `self`. */
export function promisedBy(c: Ctx, self: Citizen): Promised {
  let p = c.promised;
  if (!p) {
    p = { works: new Map(), stores: new Map(), into: new Map(), out: new Map(), arriving: new Map(), picked: new Map(), parts: new Map(), asking: self };
    for (const z of carriers(c.s)) if (z !== self) putIn(c, p, z);
    if (c.promised === null) c.promised = p;
  } else if (p.asking !== self) {
    if (p.asking) settle(c, p.asking);
    takeOut(p, self);
    p.asking = self;
  }
  return p;
}

/** The pieces the others already go and pick up at the output of `work`. */
export const pickedAt = (c: Ctx, self: Citizen, work: number): number => promisedBy(c, self).picked.get(work)?.get(ANY) ?? 0;

/** The pieces the others already go and pick up at the heap of `work`. */
export const heapPickedAt = (c: Ctx, self: Citizen, work: number): number => promisedBy(c, self).picked.get(work)?.get(HEAP) ?? 0;

/** This carrier has changed what it holds or where it goes (or its step ends): it is counted again. */
export function settle(c: Ctx, z: Citizen) {
  const p = c.promised;
  if (!p) return;
  if (p.asking === z) p.asking = null;
  else takeOut(p, z);
  putIn(c, p, z);
}
