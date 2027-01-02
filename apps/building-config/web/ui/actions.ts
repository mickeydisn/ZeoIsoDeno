/**
 * The places that grow step by step (outposts and dungeons), told as a list of actions: each action is the words of one
 * step of the engine, and where its flag is (`at`, tiles from the middle). `runPlace` grows a place on flat land, one
 * step per action, and gives what each step stands on, as plan tiles. Pure: no DOM, never throws.
 */
import {
  type DungeonId,
  DUNGEONS,
  GROWTHS as DUNGEON_GROWTHS,
  PLACES as DUNGEON_PLACES,
} from "@iso-engine/generator/building/grow/dungeons/dungeonConfig.ts";
import type { DungeonLayout } from "@iso-engine/generator/building/grow/dungeons/dungeonGraph.ts";
import {
  growDungeon,
  type GrowingDungeon,
  startDungeon,
} from "@iso-engine/generator/building/grow/dungeons/dungeonGrowing.ts";
import {
  type VillagePeople,
  VILLAGE_OUTPOSTS,
} from "@iso-engine/generator/building/grow/outposts/outpostConfig.ts";
import {
  type Outpost,
  outpostGrowth,
  pieceTiles,
} from "@iso-engine/generator/building/grow/outposts/outpostGraph.ts";
import {
  type Growth,
  growWords,
} from "@iso-engine/generator/building/grow/places/placeConfig.ts";

/** One step of a place: the words it grows, and its flag `at` (tiles from the middle; none: no flag). */
export interface Action {
  units: string[];
  /** Tiles from the middle of the place. */
  at?: [number, number];
}
export type PlaceRef = { type: "outpost"; id: VillagePeople } | {
  type: "dungeon";
  id: DungeonId;
};

export interface PlanTile {
  x: number;
  y: number;
  kind: "ground" | "path" | "square" | "house" | "piece" | "wall";
  /** The building or piece kind, where there is one. */
  label?: string;
}
/** What a step of a place is drawn from: the outpost or the dungeon layout as the engine grew it, and the seed. */
export type PlaceDrawing =
  | { kind: "outpost"; o: Outpost<VillagePeople>; seed: number }
  | { kind: "dungeon"; layout: DungeonLayout; seed: number };
export interface PlanStep {
  tiles: PlanTile[];
  /** Plan coords of the middle of the place. */
  origin: [number, number];
  skipped: string[];
  drawn: PlaceDrawing;
}

/** The growth of each place, as its file says it. */
const growthOf = (ref: PlaceRef): Growth | null =>
  ref.type === "outpost" ? VILLAGE_OUTPOSTS[ref.id].growth : DUNGEON_GROWTHS[ref.id];

/** Every place that grows, with its name and age. */
export function allPlaces(): { ref: PlaceRef; name: string; age: number }[] {
  const outposts = (Object.keys(VILLAGE_OUTPOSTS) as VillagePeople[])
    .filter((id) => VILLAGE_OUTPOSTS[id].growth)
    .map((id) => ({
      ref: { type: "outpost", id } as PlaceRef,
      name: id,
      age: VILLAGE_OUTPOSTS[id].age,
    }));
  const dungeons = (Object.keys(DUNGEON_GROWTHS) as DungeonId[])
    .filter((id) => DUNGEON_GROWTHS[id])
    .map((id) => ({
      ref: { type: "dungeon", id } as PlaceRef,
      name: DUNGEONS[id].name,
      age: DUNGEONS[id].age,
    }));
  return [...outposts, ...dungeons];
}

/** A flag as the engine reads it (placeGrowing.ts flagOf), rounded to tiles. */
const tileOf = (angle: number, distance: number): [number, number] => {
  const a = (angle * Math.PI) / 180;
  return [
    Math.round(Math.cos(a) * distance),
    Math.round(Math.sin(a) * distance),
  ];
};

/** The preset of a place, from its file: each step's words, and its flag as tiles from the middle. */
export function presetActions(ref: PlaceRef): Action[] {
  const growth = growthOf(ref);
  if (!growth) return [];
  return growth.steps.map((step, i): Action => {
    const flag = i ? step.flag : undefined;
    return flag
      ? { units: [...step.units], at: tileOf(flag.angle, flag.distance) }
      : { units: [...step.units] };
  });
}

/** The words a place knows: the keys of its growWords. */
export function wordsOf(ref: PlaceRef): string[] {
  const place = ref.type === "outpost"
    ? VILLAGE_OUTPOSTS[ref.id].place
    : DUNGEON_PLACES[ref.id];
  return Object.keys(growWords(place));
}

/** The growth of the actions: one step each, the flag of an action with `at` as the engine's own, spread none. */
function growthOfActions(actions: Action[]): Growth {
  const large = actions.length - 1;
  return {
    sizes: { small: large, medium: large, large },
    steps: actions.map((a, i) => {
      if (!a.at || !i) return { units: [...a.units] };
      const [x, y] = a.at;
      return {
        units: [...a.units],
        flag: {
          angle: (Math.atan2(y, x) * 180) / Math.PI,
          distance: Math.hypot(x, y),
          spread: [0, 0],
        },
      };
    }),
  };
}

const outpostTiles = (o: Outpost<VillagePeople>): PlanTile[] => {
  const out: PlanTile[] = [];
  for (const [x, y] of o.ground) out.push({ x, y, kind: "ground" });
  for (const [x, y] of o.square) out.push({ x, y, kind: "square" });
  for (const [x, y] of o.paths) out.push({ x, y, kind: "path" });
  for (const h of o.houses) {
    for (const t of h.tiles) {
      out.push({ x: t.x, y: t.y, kind: "house", label: h.kind });
    }
  }
  for (const p of o.pieces) {
    for (const [x, y] of pieceTiles(p)) {
      out.push({ x, y, kind: "piece", label: p.kind });
    }
  }
  // a fence side lies on tile edges: it is shown on the tile it is the edge of, inside
  for (const { a, b } of o.fence) {
    out.push({
      x: Math.floor((a[0] + b[0]) / 2),
      y: Math.floor((a[1] + b[1]) / 2),
      kind: "wall",
    });
  }
  return out;
};

const dungeonTiles = (g: GrowingDungeon): PlanTile[] => {
  const l = g.layout, out: PlanTile[] = [];
  for (const [x, y] of l.ground) out.push({ x, y, kind: "ground" });
  for (const [x, y] of l.paths) out.push({ x, y, kind: "path" });
  for (const [x, y] of [...l.yards, ...l.courts]) {
    out.push({ x, y, kind: "square" });
  }
  for (const t of l.things) {
    for (const [x, y] of t.solid) {
      out.push({ x, y, kind: "piece", label: t.kind });
    }
  }
  for (const [x, y] of l.wall) out.push({ x, y, kind: "wall" });
  return out;
};

/**
 * Grows a place on flat land, one step per action (`at` as a flag from the middle, none for the first), and gives what
 * each step stands on. Errors (a step that cannot close, no action) come back as `error`, with the steps before it.
 */
export function runPlace(
  ref: PlaceRef,
  seed: number,
  actions: Action[],
): { steps: PlanStep[]; error?: string } {
  const steps: PlanStep[] = [];
  if (!actions.length) return { steps, error: "no action" };
  try {
    const growth = growthOfActions(actions);
    if (ref.type === "outpost") {
      for (
        const o of outpostGrowth(
          ref.id,
          seed,
          actions.length - 1,
          undefined,
          growth,
        )
      ) {
        steps.push({
          tiles: outpostTiles(o),
          origin: [0, 0],
          skipped: [...o.skipped],
          drawn: { kind: "outpost", o, seed },
        });
      }
    } else {
      let g: GrowingDungeon | null = startDungeon(ref.id, seed, "flat", growth);
      const origin: [number, number] = [80, 80];
      while (g) {
        steps.push({
          tiles: dungeonTiles(g),
          origin,
          skipped: [...g.skipped],
          drawn: { kind: "dungeon", layout: g.layout, seed },
        });
        g = g.last ? null : growDungeon(g);
      }
    }
    if (steps.length !== actions.length) {
      return { steps, error: `${steps.length} of ${actions.length} steps` };
    }
    return { steps };
  } catch (e) {
    return { steps, error: e instanceof Error ? e.message : String(e) };
  }
}
