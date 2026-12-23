/**
 * The plan of a second town: where its houses, street, square, yard and fields are. A pure function of its
 * place, its rank, its homes and the water around; nothing is saved (see CITY.md).
 */
import { SPECIALITY, townHomes, townRank } from "./townLife.ts";
import type { Town } from "./worldTypes.ts";

export type TownLook = "hamlet" | "village" | "burg" | "town";
export const lookOfRank = (rank: number): TownLook => (rank >= 4 ? "town" : rank === 3 ? "burg" : rank === 2 ? "village" : "hamlet");

/** A building of the plan: its build, its north-west tile and its turn (0: front to the south, 2: to the north). */
export interface PlanThing { build: string; x: number; y: number; r: number; w: number; h: number; house?: boolean }
/** A small thing drawn by the town itself, over a rectangle of tiles. */
export interface PlanProp { type: "field" | "garden" | "fence" | "well" | "logs"; x: number; y: number; w: number; h: number }
export interface TownPlan {
  look: TownLook;
  things: PlanThing[];
  props: PlanProp[];
  /** Tile "x,y" -> path kind, as in the paths of the game. */
  paving: Record<string, true | "stone" | "flagstone">;
  /** Where people gather in the evening, and where they work. */
  fire: { x: number; y: number };
  yard: { x: number; y: number };
}

export type SizeOf = (build: string) => { w: number; h: number };

/** Ring of the huts of a hamlet around the fire: x, y, turn. */
const RING: [number, number, number][] = [
  [-1, -5, 0], [-1, 3, 2], [-5, -1, 3], [3, -1, 1], [-5, -5, 0], [3, 3, 2], [-5, 3, 2], [3, -5, 0],
  [-1, -9, 0], [-1, 7, 2], [-9, -1, 3], [-5, -9, 0], [-5, 7, 2], [3, -9, 0],
];

/** Street (north edge, south edge), half square, gap between two houses, paving, house of each look. */
const STREETS = {
  village: { top: -1, bottom: 1, half: 4, gap: 1, kind: true, house: "cabane_a" },
  burg: { top: -1, bottom: 1, half: 5, gap: 1, kind: "flagstone", house: "timberhouse" },
  town: { top: -2, bottom: 2, half: 4, gap: 0, kind: "stone", house: "townblock" },
} as const;

export function townPlan(t: Town, size: SizeOf, wet: (x: number, y: number) => boolean = () => false): TownPlan {
  const look = lookOfRank(townRank(t)), things: PlanThing[] = [], props: PlanProp[] = [];
  const paving: TownPlan["paving"] = {};
  const dry = (x: number, y: number, w: number, h: number) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (wet(t.x + x + i, t.y + y + j)) return false;
    return true;
  };
  const add = (build: string, x: number, y: number, r = 0, house = false) => {
    const s = size(build), turned = r % 2 === 1;
    const w = turned ? s.h : s.w, h = turned ? s.w : s.h;
    if (!dry(x, y, w, h)) return false;
    things.push({ build, x: t.x + x, y: t.y + y, r, w, h, ...(house ? { house } : {}) });
    return true;
  };
  const prop = (type: PlanProp["type"], x: number, y: number, w: number, h: number) => {
    if (dry(x, y, w, h)) props.push({ type, x: t.x + x, y: t.y + y, w, h });
  };
  const pave = (x0: number, y0: number, x1: number, y1: number, kind: true | "stone" | "flagstone") => {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (!wet(t.x + x, t.y + y)) paving[`${t.x + x},${t.y + y}`] = kind;
  };

  const homes = townHomes(t), spec = SPECIALITY[t.biome];
  let east = 6;
  let fire = { x: 0, y: 0 };
  if (look === "hamlet") {
    add("campfire", 0, 0);
    prop("well", -2, 0, 1, 1);
    add("woodpile", 2, -2);
    add("slab", -2, 2);
    for (let i = 0, placed = 0; i < RING.length && placed < homes; i++) if (add("hut", ...RING[i], true)) placed++;
    pave(-2, -2, 3, 3, true);
    pave(3, 0, 8, 1, true);
    east = 8;
  } else {
    const s = STREETS[look], wide = size(s.house).w, deep = size(s.house).h, pitch = wide + s.gap;
    let west = -s.half;
    for (let i = 0, placed = 0; i < 60 && placed < homes; i++) {
      // north and south in turn, east then west: the i-th slot never moves as the town grows
      const north = i % 2 === 0, k = i >> 1, right = k % 2 === 0, n = k >> 1;
      const x = right ? s.half + n * pitch : -s.half - (n + 1) * pitch + s.gap;
      const y = north ? s.top - deep : s.bottom;
      const build = look === "town" && n === 0 ? "cornerblock" : s.house;
      if (!add(build, x, y, north ? 0 : 2, true)) continue;
      placed++;
      east = Math.max(east, x + wide);
      west = Math.min(west, x);
      if (look !== "town") prop("garden", x, north ? y - 2 : y + deep, wide, 2);
    }
    pave(west, s.top, east + 6, s.bottom, s.kind);
    if (look === "village") {
      pave(-s.half, -s.half, s.half, s.half, true);
      fire = { x: 0, y: 2 };
      add("campfire", 0, 2);
      prop("well", -1, -3, 1, 1);
      add("relay", -4, 1); // the small market: two loaded carts
      add("relay", 2, 1);
    } else if (look === "burg") {
      pave(-s.half, -s.half, s.half, s.half, "flagstone");
      fire = { x: 0, y: 0 };
      add("belfry", 1, -5);
      prop("well", -3, -3, 1, 1);
      add("bakery", -4, 2);
      add("carpenter", 1, 2);
      add("relay", -4, -5);
    } else {
      pave(-s.half, -6, s.half, s.top, "stone");
      fire = { x: 0, y: -3 };
      add("townfountain", -1, -5);
      add("kiosk", -3, -4);
      add("cafetables", 2, -4);
    }
  }

  // the yard of the speciality, at the east edge: its building north of the street, its fields or stacks south
  const x = east + 2;
  if (spec) {
    const s = size(spec.build);
    add(spec.build, x, (look === "town" ? -2 : -1) - s.h);
    if (spec.item === "grain") {
      prop("field", x, 2, 5, 4);
      prop("field", x + 6, 2, 5, 4);
      prop("field", x + 6, -5, 5, 4);
      prop("fence", x - 1, 1, 13, 6);
    } else {
      prop("logs", x, 2, 3, 2);
      if (look !== "hamlet") add(spec.build, x + 4, 2, 2);
      prop("fence", x - 1, 1, 9, 5);
    }
  }
  return { look, things, props, paving, fire: { x: t.x + fire.x, y: t.y + fire.y }, yard: { x: t.x + x + 1, y: t.y } };
}

/** The tiles where no tree nor bush may stand: under the plan, and one tile around. */
export function planCover(p: TownPlan): string[] {
  const out = new Set<string>();
  const cover = (x: number, y: number, w: number, h: number) => {
    for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) out.add(`${x + i},${y + j}`);
  };
  for (const a of [...p.things, ...p.props]) cover(a.x, a.y, a.w, a.h);
  for (const k of Object.keys(p.paving)) {
    const [x, y] = k.split(",").map(Number);
    cover(x, y, 1, 1);
  }
  return [...out];
}
