/**
 * The buildings of the age-2 camp as cut shapes, laid as the nave is (dungeonsCut.ts): the barracks behind their
 * stakes, the store and the mud houses, their walls at x or y = ±H under torn roofs. What ends a wing and takes a bend,
 * a T or a cross is a drawing of the camp (dungeons.ts) taken off its footing. Pure.
 */
import { DUNGEON_THINGS } from "../dungeons.ts";
import { face, H, heap, move, pick, range, skull } from "../dungeonsRich.ts";
import { box, cyl, type Primitive, Q, type Rng, rod, turned } from "../../homes/homesTools.ts";

interface Style {
  wall: string;
  trim: string;
  floor: string;
  roof: string;
  h: number;
  inside(rng: Rng): Primitive[];
  /** A stretch of wall its own way, 0.6 long about (x, y). */
  seg?(rng: Rng, x: number, y: number, h: number): Primitive[];
}
const STYLES: Record<"barracks" | "depot" | "bivouac", Style> = {
  barracks: {
    wall: "stake", trim: "stakeB", floor: "track", roof: "red", h: 1.3,
    inside: (rng) => [-0.6, 0.45].map((y) => box(rng() < 0.5 ? "redF" : "creamB", 1.4, 0.5, 0.18, (rng() - 0.5) * 0.3, y, 0.06, (rng() - 0.5) * 0.3)),
    seg: (rng, x, y, h) => [-0.2, 0, 0.2].flatMap((t) => { const top = h * (0.85 + rng() * 0.25); return [cyl(pick(rng, ["stake", "stakeB"]), 0.1, top, x + t, y, 0, 6, 0.09), cyl("stakeC", 0.09, 0.22, x + t, y, top, 6, 0.004)]; }),
  },
  depot: { wall: "stakeC", trim: "rust", floor: "stakeB", roof: "cream", h: 1.35, inside: (rng) => [box("stake", 0.7, 0.7, 0.6, -0.45, 0.35, 0.06, rng() * 0.4), box("stakeB", 0.5, 0.5, 0.45, -0.45, 0.35, 0.66, rng()), cyl("rust", 0.28, 0.6, 0.5, -0.2, 0.06, 10), cyl("iron", 0.3, 0.06, 0.5, -0.2, 0.31, 10)] },
  bivouac: { wall: "clay", trim: "pitB", floor: "trackB", roof: "indigoF", h: 1.15, inside: (rng) => [box("indigo", 1.1, 0.8, 0.04, 0, 0, 0.06, rng() * 3), cyl("clay", 0.22, 0.35, 0.6, 0.5, 0.06, 9, 0.12), cyl("clay", 0.18, 0.28, -0.6, -0.4, 0.06, 9, 0.1), ...(rng() < 0.4 ? skull(0, 0, 0.1, 1.6) : [])] },
};

/** Sides as quarter turns from the wall seen along -y. */
const N = 0, E = 1, S = 2, W = 3;
type Look = "whole" | "breach" | "door";

/** A length of wall on side `s`, from `a` to `b` along it. */
function wall(st: Style, s: number, a: number, b: number, look: Look, rng: Rng): Primitive[] {
  const out: Primitive[] = [], mid = (a + b) / 2;
  const stretch = (x0: number, x1: number, h: number) => {
    if (x1 - x0 < 0.05) return;
    if (st.seg) {
      // the stakes at a fifth of a tile apart, whatever the length
      for (let i = 0, n = Math.max(1, Math.round((x1 - x0) / 0.6)); i < n; i++) out.push(...st.seg(rng, x0 + (i + 0.5) * (x1 - x0) / n, -H, h));
      return;
    }
    out.push(box(st.wall, x1 - x0, 0.26, h, (x0 + x1) / 2, -H, 0), box(st.trim, x1 - x0, 0.3, 0.09, (x0 + x1) / 2, -H, h));
  };
  if (look === "breach") {
    stretch(a, mid - 0.2, st.h), stretch(mid + 0.2, b, st.h * 0.75);
    out.push(...heap(mid, -1.3, 0.25, 0.1, 0.18, rng, 4), rod([mid - 0.4, -H - 0.1, 0.55], [mid + 0.25, -0.8, 0.12], 0.06, 0.06, st.trim, 5));
  } else if (look === "door") {
    stretch(a, mid - 0.32, st.h), stretch(mid + 0.32, b, st.h);
    out.push(box("void", 0.56, 0.04, 0.06, mid, -H, 0), ...[-1, 1].map((k) => cyl(st.trim, 0.08, st.h + 0.15, mid + k * 0.34, -H - 0.05, 0, 6)), box(st.trim, 0.84, 0.16, 0.12, mid, -H - 0.05, st.h + 0.12));
  } else {
    stretch(a, b, st.h);
    out.push(rod([a, -H - 0.14, st.h * 0.6], [b, -H - 0.14, st.h * 0.6], 0.035, 0.035, st.trim, 4));
  }
  return turned(out, s * Q);
}

const RISE = 0.7;
/** The floor from (x0, y0) to (x1, y1) and the sand blown on it. */
const floor = (st: Style, x0: number, x1: number, y0: number, y1: number, rng: Rng): Primitive[] => [
  box(st.floor, x1 - x0, y1 - y0, 0.06, (x0 + x1) / 2, (y0 + y1) / 2, 0),
  ...range(Math.round((x1 - x0) * (y1 - y0))).map(() => box("duneB", 0.3, 0.2, 0.012 + rng() * 0.02, x0 + 0.2 + rng() * (x1 - x0 - 0.4), y0 + 0.15 + rng() * (y1 - y0 - 0.3), 0.06, rng() * 0.5)),
];
/** One slope of the roof, on the east or the west, from y = a to b; `torn`: only its lower part, ragged. */
function slope(st: Style, east: boolean, a: number, b: number, rng: Rng, torn = false): Primitive[] {
  const k = east ? 1 : -1, x0 = k * (H + 0.12), x1 = torn ? k * H * (0.45 + rng() * 0.2) : 0, z = (x: number) => st.h + 0.08 + RISE * (1 - Math.abs(x) / H);
  return face(st.roof, [[x0, a, z(x0)], [x0, b, z(x0)], [x1, torn ? b - rng() * 0.25 : b, z(x1)], [x1, a, z(x1)]], 0.07);
}
/** A rafter across the hall at `y`, and its ridge post. */
const rafter = (st: Style, y: number): Primitive[] => [-1, 1].map((k) => rod([k * (H + 0.1), y, st.h + 0.05], [0, y, st.h + 0.05 + RISE], 0.045, 0.045, st.trim, 4));
const ridge = (st: Style, a: number, b: number): Primitive => rod([0, a, st.h + 0.08 + RISE], [0, b, st.h + 0.08 + RISE], 0.055, 0.055, st.trim, 5);

/** A row of the straight wing: 0 under its roof, 1 burst, 2 with a way through. */
function row(st: Style, look: number, rng: Rng): Primitive[] {
  const out: Primitive[] = [
    ...floor(st, -H, H, -0.5, 0.5, rng),
    ...wall(st, W, -0.5, 0.5, look === 2 ? "door" : look === 1 ? "breach" : "whole", rng), ...wall(st, E, -0.5, 0.5, look === 2 ? "door" : "whole", rng),
    ...rafter(st, 0),
  ];
  if (look === 0) out.push(...slope(st, false, -0.5, 0.5, rng), ...slope(st, true, -0.5, 0.5, rng), ridge(st, -0.5, 0.5));
  if (look === 1) out.push(...st.inside(rng), ...slope(st, true, -0.5, 0.5, rng, true), ...heap(-0.2, 0, 0.4, 0.3, 0.3, rng, 5));
  if (look === 2) out.push(...slope(st, false, -0.5, 0.5, rng, true), ...slope(st, true, -0.5, 0.5, rng, true), ridge(st, -0.5, 0.5));
  return out;
}

/** The gable row that closes a wing, its door. */
function end(st: Style, rng: Rng): Primitive[] {
  const top = st.h + 0.08 + RISE;
  return [
    ...floor(st, -H, H, -H, 0.5, rng),
    ...wall(st, N, -H, -0.4, "whole", rng), ...wall(st, N, -0.4, 0.4, "door", rng), ...wall(st, N, 0.4, H, "whole", rng),
    ...wall(st, W, 0.5, H, "whole", rng), ...wall(st, E, -H, -0.5, "whole", rng),
    ...face(st.roof, [[-H, -H - 0.02, st.h], [H, -H - 0.02, st.h], [0, -H - 0.02, top]], 0.08),
    ...slope(st, false, -0.5, 0.5, rng, true), ...slope(st, true, -0.5, 0.5, rng), ridge(st, -1.3, 0.5),
    ...[-1, 1].map((s) => cyl(st.trim, 0.12, st.h + 0.4, s * H, -H, 0, 7, 0.09)), ...skull(0, -H - 0.14, st.h + 0.25, 1.8),
  ];
}

const DOORWAYS = { turn: [E, S], fork: [N, E, S], cross: [N, E, S, W] };
/** The floor of a whole 3x3 and the walls up to the sides that go on: at each open side a short wall on either hand. */
function joint(st: Style, open: readonly number[], rng: Rng, closed: boolean): Primitive[] {
  const out: Primitive[] = [box(st.floor, 2 * H, 2 * H, 0.06, 0, 0, 0)];
  for (const s of [N, E, S, W]) {
    if (open.includes(s)) {
      out.push(...turned([box(st.floor, 2 * H, 1.5 - H, 0.06, 0, -(1.5 + H) / 2, 0)], s * Q));
      // the two returns of the arm that leaves by this side
      out.push(...wall(st, (s + 1) % 4, -1.5, -H, "whole", rng), ...wall(st, (s + 3) % 4, H, 1.5, "whole", rng));
    } else if (closed) out.push(...wall(st, s, -H, -0.5, "whole", rng), ...wall(st, s, -0.5, 0.5, "door", rng), ...wall(st, s, 0.5, H, "whole", rng));
  }
  return out;
}
/** A bend, a T or a cross of the hall: a hip roof with a slope to each closed side, the others open to the ways. */
function hall(st: Style, open: readonly number[], rng: Rng): Primitive[] {
  const z = st.h + 0.08, top = z + RISE, e = H + 0.12;
  const out = [...joint(st, open, rng, true), ...st.inside(rng), cyl(st.trim, 0.1, top, 0, 0, 0, 7)];
  for (const s of [N, E, S, W]) {
    const gone = open.includes(s) && s !== N;
    out.push(...turned(gone ? [rod([-e, -e, z], [0, 0, top], 0.05, 0.05, st.trim, 4)] : [...face(st.roof, [[-e, -e, z], [e, -e, z], [0, 0, top]], 0.07), rod([-e, -e, z], [0, 0, top], 0.05, 0.05, st.trim, 4)], s * Q));
  }
  return out;
}

/** `prims` made `k` times as large on the ground and `up` times as high. */
const sized = (prims: Primitive[], k: number, up: number): Primitive[] => prims.map((p) => {
  const [x, y, z] = p.pos ?? [0, 0, 0], [a, b, c] = p.scale ?? [1, 1, 1];
  return { ...p, pos: [x * k, y * k, z * up], scale: [a * k, b * k, c * up] };
});
/** A drawing of the camp off its footing, set on the floor. The chief's pavilion, 7 by 7 on the sand, is brought down to the 3 by 3. */
const thing = (name: string, rng: Rng): Primitive[] => {
  if (name === "pavilion") return sized(DUNGEON_THINGS.pavilion(rng, 7).slice(1), 0.48, 1.05);
  const out = move(DUNGEON_THINGS[name](rng, 3).slice(2), 0, 0, -0.14);
  // the chiefs' tent stands over the roofs about it
  return name === "roundTent" ? sized(out, 1, 1.3) : out;
};
/** The end of a wing: the drawing over the whole 3x3, its front to -y, the walls of the wing coming to it. */
const headed = (st: Style, name: string) => (rng: Rng): Primitive[] => [
  box(st.floor, 2.9, 2.9, 0.06, 0, 0, 0), ...wall(st, W, -1.5, -1.05, "whole", rng), ...wall(st, E, 1.05, 1.5, "whole", rng), ...thing(name, rng),
];
/** The annex of a joint: the drawing in the angle, the ways of the hall coming to it. */
const annex = (st: Style, name: string, open: readonly number[]) => (rng: Rng): Primitive[] => [...joint(st, open, rng, false), ...thing(name, rng)];

/** A building of the camp: its kinds, their words, their drawings. */
function building(id: keyof typeof STYLES, title: string, head: [string, string, string], bend: [string, string, string], fork: [string, string, string]) {
  const st = STYLES[id], kind = `d${id}`;
  return {
    ruin: { dungeon: "camp" as const, kind, head: head[0], bend: bend[0], fork: fork[0], cross: true, name: title, looks: ["couverte", "crevée", "avec passage"] },
    names: { [kind]: title.slice(3).replace(/^./, (c) => c.toUpperCase()), [head[0]]: head[2], [bend[0]]: bend[2], [fork[0]]: fork[2] },
    own: {
      [kind]: {
        End: (rng: Rng) => end(st, rng),
        Line: (rng: Rng, at: number) => row(st, at, rng),
        Turn: (rng: Rng) => hall(st, DOORWAYS.turn, rng),
        Fork: (rng: Rng) => hall(st, DOORWAYS.fork, rng),
      },
    },
    joined: {
      [head[0]]: { Head: headed(st, head[1]) },
      [bend[0]]: { Turn: annex(st, bend[1], DOORWAYS.turn) },
      [fork[0]]: { Fork: annex(st, fork[1], DOORWAYS.fork), Cross: annex(st, fork[1], DOORWAYS.cross) },
    },
  };
}

/** Each: what ends a wing, takes a bend, takes a T or a cross, as [kind, drawing, name]. */
export const CAMP_BUILDINGS = {
  barracks: building("barracks", "La caserne", ["dpens", "cage", "Cage aux captifs"], ["dfort", "tower", "Fortin de guet"], ["dbigtower", "greatTower", "Grande tour de guet"]),
  depot: building("depot", "Le dépôt", ["dstock", "crates", "Réserves"], ["drotunda", "wagon", "Rond de chariots"], ["dbeacon", "pavilion", "Pavillon du butin"]),
  bivouac: building("bivouac", "Le bivouac", ["dwartent", "tent", "Grande tente"], ["dyurt", "fire", "Cuisines"], ["dlookout", "roundTent", "Tente des chefs"]),
};
