/**
 * The workshops of age 2 (grow_craft2): cells of a house. Walls, door and roof are the house kit's own;
 * what tells the trade is its roof tint, the wide openings on its walls (on every side, the view turns) and,
 * on the one cell of a block named "<craft>Sign" (`sign`), an open corner with the trade's big object, taken
 * from the single building of that trade, and an emblem standing above the roof.
 */
import { pick, sub, subRng } from "../../../asset/voxelEnv/params.ts";
import type { HullPrim, Primitive } from "../../../asset/voxelEnv/types.ts";
import { isOuter } from "../edges.ts";
import { turnPrim, wallAlongN, wallParams } from "../parts.ts";
import type { ParamTree, TileShape } from "../types.ts";
import { rod } from "./camp.ts";
import { brickKiln } from "./forgedKilns.ts";
import { beam, block, glowWindow, stack, wheel } from "./forgedParts.ts";
import { hameau } from "./hameau.ts";
import { LOT2 } from "./hameauLot2.ts";
import { barrel, box, cyl, grown, heap, moved, sack, turned, type Rng } from "./hameauOutils.ts";
import { house, HOUSE_DEFAULTS, roofPrims } from "./house.ts";
import type { KitContext } from "./kit.ts";

/** The sawyer's great log under its frame saw, the driving wheel, the sawn planks. Front toward -y. */
function carpenterWorks(rng: Rng): Primitive[] {
  const out: Primitive[] = [];
  const lz = 0.34, r = 0.26;
  // the log on two sleepers, its end with the growth rings toward the front
  for (const y of [-0.42, 0.22]) out.push(...block("wTimber", 0.72, 0.14, 0.1, 0, y, 0, "wTimberHi", 0.03));
  out.push(rod([0, -0.66, lz], [0, 0.42, lz], r, r, "wTimber", 11));
  [[0.88, "wEnd"], [0.58, "wTimber"], [0.44, "wEnd"], [0.14, "wTimberB"]].forEach(([k, role], i) => {
    out.push(rod([0, -0.67 - i * 0.008, lz], [0, -0.66 - i * 0.008, lz], r * (k as number), r * (k as number), role as string, 10));
  });
  // the frame saw astride it
  for (const x of [-0.38, 0.38]) out.push(...beam([x, -0.12, 0], [x, -0.12, 1.08], 0.07));
  out.push(...beam([-0.48, -0.12, 1.1], [0.48, -0.12, 1.1], 0.06));
  out.push(box("wSawn", 0.62, 0.08, 0.08, 0, -0.12, 0.92), box("wSawn", 0.62, 0.08, 0.08, 0, -0.12, 0.34), box("wPlateHi", 0.34, 0.03, 0.58, -0.02, -0.12, 0.38));
  for (let i = 0; i < 4; i++) out.push(rod([0.14, -0.12, 0.44 + i * 0.13], [0.27, -0.12, 0.39 + i * 0.13], 0.06, 0.005, "wPlateHi", 4));
  out.push(...wheel(-0.56, 0.3, 0.4, 0.36, "wOchre", "wTimber", { thick: 0.07, spokes: 6, teeth: 10 }));
  // the sawn planks with their sticks, and the log pile
  for (let i = 0; i < 6; i++) {
    for (const dx of [-0.11, 0.11]) out.push(...block((i + (dx > 0 ? 1 : 0)) % 3 ? "wEnd" : "wSawn", 0.2, 0.82 - rng() * 0.08, 0.065, 0.62 + dx, -0.28, 0.02 + i * 0.095, "", 0.015));
  }
  for (const [x, z] of [[-0.66, 0.09], [-0.48, 0.09], [-0.3, 0.09], [-0.57, 0.24], [-0.39, 0.24], [-0.48, 0.39]]) {
    out.push(rod([x, -0.74, z], [x, -0.28, z], 0.088, 0.088, "wTimberB", 8), rod([x, -0.755, z], [x, -0.74, z], 0.074, 0.074, "wEnd", 8));
  }
  return out;
}

/** The brick kiln as the corner of the building: its dome stands out, the stack goes through the roof. Outer corner at (-,-). */
function kilnWorks(rng: Rng): Primitive[] {
  // the dome, hoops and fire door of the old kiln, without its yard: what stands on its middle
  const whole = brickKiln(rng, 0.5);
  const cx = -0.2, cy = -0.22;
  const dome = whole.filter((p) => {
    const [x, y, z] = p.pos ?? [0, 0, 0];
    return z >= 0.05 && Math.hypot(x - cx, y - cy) < 0.9 && !(p.role === "wRed" || p.role === "wBrick" || p.role === "wEnd" || p.role === "wTimberB" || p.role === "wDust") && y > cy - 0.3 || p.role === "wBrickHi" && p.shape === "lathe";
  });
  const out: Primitive[] = moved(turned(moved(dome, -cx, -cy), Math.PI), -0.34, -0.34);
  out.push(...stack(-0.06, -0.06, 0.6, 1.8, 0.24, "wBrickB", 7, "smokeB"));
  // bricks fired and drying, against the dome
  for (let i = 0; i < 12; i++) out.push(box(i % 3 ? "wRed" : "wBrick", 0.2, 0.14, 0.09, 0.24 + (i % 2) * 0.22, -0.66, 0.02 + Math.floor(i / 2) * 0.095));
  for (let i = 0; i < 6; i++) out.push(box("wEnd", 0.14, 0.2, 0.08, -0.7 + (i % 2) * 0.02, 0.14 + Math.floor(i / 2) * 0.22, 0.02 + (i % 2) * 0.085));
  return out.map((p) => (p.role === "wBrickHi" ? { ...p, role: "kilnBrick" } : p.role === "wBrickB" ? { ...p, role: "kilnBrickB" } : p));
}

/** The old loom, its warp and half-made cloth, a rack of dyed cloths and wool baskets. Front toward -y. */
function loomWorks(rng: Rng): Primitive[] {
  const whole = LOT2.metier_tisser({} as ParamTree, rng, rng, 0.9, 0);
  // the frame and its cloth: what lies on the old loom's own place
  const frame = whole.filter((p) => {
    const [x, y, z] = p.pos ?? [0, 0, 0];
    return x > -1.45 && x < 0.45 && y > -0.3 && y < 1.15 && z >= 0 && !/^(earth|earthDark|spoil|stoneDark)$/.test(p.role);
  });
  const out: Primitive[] = moved(grown(moved(frame, 0.5, -0.45), 0.82), -0.2, -0.56);
  // the dyed cloths on their tall rack, out of the roof's shade, on the other side of the corner
  const colors = ["clothRed", "clothBlue", "linen", "clothOchre"];
  for (const y of [-0.5, 0.42]) out.push(...beam([-0.76, y, 0], [-0.76, y, 1.04], 0.045, "wTimber", false));
  out.push(rod([-0.76, -0.56, 1.02], [-0.76, 0.48, 1.02], 0.035, 0.035, "wTimber", 6));
  colors.forEach((c, i) => out.push(box(c, 0.04, 0.2, 0.74 - (i % 2) * 0.16, -0.78, -0.37 + i * 0.22, 0.27 + (i % 2) * 0.16)));
  for (const [x, y, c] of [[0.66, -0.72, "clothRed"], [0.7, -0.4, "clothBlue"]] as const) {
    out.push(cyl("wicker", 0.15, 0.24, x, y, 0, 9, 0.19), cyl(c, 0.16, 0.09, x, y, 0.24, 8, 0.07));
  }
  return out;
}

/** A single building of age 2 without its ground and awnings, scaled and set down at (x, y). */
function old(piece: string, k: number, x: number, y: number, ctx: KitContext): Primitive[] {
  const all = { layer: "H", sides: ["out", "out", "out", "out"], notches: [] } as unknown as TileShape;
  const prims = hameau.generate({ ...hameau.defaults, piece, fill: 80 }, all, { ...ctx, seed: 7919 });
  return moved(grown(prims.filter((p) => !/^(earth|earthDark|spoil|smoke|smokeB|wDust|thatch|thatchB|thatchC|wSlab\w*)$/.test(p.role)), k), x, y);
}

/** The big object of a trade, out of the corner between sides 3 and 0, past the eave. */
function works(kind: string, rng: Rng, ctx: KitContext): Primitive[] {
  switch (kind) {
    case "carpenter":
      return moved(grown(carpenterWorks(rng), 1.05), -0.35, -0.95);
    case "kiln":
      return kilnWorks(rng);
    case "loom":
      return loomWorks(rng);
    case "ropewalk":
      return old("cordier", 0.56, -0.5, -0.72, ctx);
    case "stonecutter":
      return old("tailleur", 0.62, -0.55, -0.65, ctx);
    case "engraver":
      return old("graveur", 0.6, -0.55, -0.62, ctx);
    case "grinder":
      return old("mortier", 0.82, -0.52, -0.55, ctx);
    case "tarpit":
      return old("fosse_goudron", 0.85, -0.55, -0.55, ctx);
    default:
      return old("bas_fourneau", 0.9, -0.42, -0.42, ctx);
  }
}

/** What stands above the roof of a block, to be seen from the four sides. */
function emblem(kind: string): Primitive[] {
  const mast = (h: number) => box("post", 0.1, 0.1, h - 0.9, 0, 0, 0.9);
  const jib = (z: number) => [box("post", 0.8, 0.08, 0.08, -0.2, 0, z), box("post", 0.08, 0.8, 0.08, 0, -0.2, z)];
  const rope = (x: number, y: number, z0: number, z1: number) => rod([x, y, z0], [x, y, z1], 0.018, 0.018, "wRope", 5);
  switch (kind) {
    case "kiln":
      return stack(0, 0, 0.8, 1.55, 0.23, "kilnBrickB", 7, "smokeB");
    case "smelter":
      return [...stack(0, 0, 0.8, 1.95, 0.26, "wSoot", 11, "wSoot"), cyl("wGlow", 0.19, 0.06, 0, 0, 2.82, 8)];
    case "tarpit":
      return [cyl("tar", 0.15, 1.3, 0, 0, 0.8, 8), cyl("wIron", 0.24, 0.07, 0, 0, 2.1, 8), ...[0, 1, 2].map((i) => cyl("tarSmoke", 0.13 + i * 0.05, 0.14, 0.05 * i, 0.04 * i, 2.26 + i * 0.22, 7, 0.09 + i * 0.05))];
    case "carpenter":
      return [mast(2.25), ...jib(2.15), rope(-0.55, 0, 1.82, 2.16), rod([-0.55, -0.36, 1.74], [-0.55, 0.36, 1.74], 0.13, 0.13, "wTimber", 9), ...[-0.375, 0.375].map((y) => rod([-0.55, y - 0.01, 1.74], [-0.55, y + 0.01, 1.74], 0.11, 0.11, "wEnd", 9))];
    case "stonecutter":
      return [mast(2.3), ...jib(2.2), rope(0, -0.55, 1.92, 2.2), box("stonePale", 0.36, 0.36, 0.28, 0, -0.55, 1.64), rope(-0.55, 0, 1.92, 2.2), box("stonePale", 0.26, 0.26, 0.22, -0.55, 0, 1.7)];
    case "ropewalk":
      return [mast(2.05), ...wheel(0, -0.09, 2.05, 0.36, "wRope", "wTimber", { thick: 0.1, spokes: 6 }), ...wheel(-0.09, 0, 2.05, 0.36, "wRope", "wTimber", { thick: 0.1, spokes: 6 }).map((p) => turnPrim(p, 0))];
    case "grinder":
      return [mast(1.75), cyl("stonePale", 0.4, 0.17, 0, 0, 1.75, 12), cyl("wPit", 0.09, 0.03, 0, 0, 1.92, 8), box("post", 1.0, 0.08, 0.08, 0.12, 0, 1.94)];
    case "engraver":
    case "loom": {
      const [a, b] = kind === "loom" ? ["clothBlue", "linen"] : ["clothRed", "clothOchre"];
      return [mast(2.5), ...jib(2.38), box(a, 0.55, 0.04, 0.6, -0.33, 0, 1.78), box(b, 0.04, 0.55, 0.6, 0, -0.33, 1.78), box(b, 0.55, 0.045, 0.12, -0.33, 0, 1.98), box(a, 0.045, 0.55, 0.12, 0, -0.33, 1.98)];
    }
    default:
      return [];
  }
}

/** The wide opening of a trade, along the N side. */
function opening(kind: string, rng: Rng): Primitive[] {
  const y = -0.46;
  const out: Primitive[] = [
    ...[-0.46, 0.46].map((x) => box("post", 0.09, 0.12, 1, x, y, 0)),
    box(`wall_${kind}`, 1, 0.1, 0.22, 0, y, 0.78), box("post", 1, 0.14, 0.07, 0, y - 0.02, 0.72),
    box("wPit", 0.84, 0.03, 0.74, 0, -0.3, 0),
    ...[-0.42, 0.42].map((x) => box("base", 0.03, 0.18, 0.72, x, -0.38, 0)),
  ];
  switch (kind) {
    case "kiln":
      out.push(box("base", 0.86, 0.1, 0.72, 0, y + 0.02, 0));
      for (const x of [-0.21, 0.21]) out.push(...moved(turned(glowWindow(0, 0, 0.2, 0.22, 0.26, 1), Math.PI), x, y - 0.05));
      for (let i = 0; i < 5; i++) out.push(box(i % 2 ? "wRed" : "wBrick", 0.16, 0.1, 0.09, -0.32 + i * 0.16, -0.58, 0.01));
      break;
    case "smelter":
      out.push(box("base", 0.86, 0.1, 0.72, 0, y + 0.02, 0), ...moved(turned(glowWindow(0, 0, 0.14, 0.5, 0.42, 3), Math.PI), 0, y - 0.05));
      for (let i = 0; i < 4; i++) out.push(box("wPlateHi", 0.13, 0.22, 0.08, -0.25 + i * 0.17, -0.64, 0.01));
      break;
    case "loom":
      ["clothRed", "linen", "clothBlue", "clothOchre"].forEach((c, i) => out.push(box(c, 0.18, 0.04, 0.5 - (i % 2) * 0.12, -0.3 + i * 0.2, y - 0.04, 0.22 + (i % 2) * 0.12)));
      out.push(rod([-0.42, y - 0.04, 0.72], [0.42, y - 0.04, 0.72], 0.02, 0.02, "wTimber", 6));
      for (const x of [-0.2, 0.22]) out.push(cyl("wicker", 0.12, 0.18, x, -0.62, 0, 9, 0.15), cyl(x < 0 ? "clothOchre" : "clothRed", 0.12, 0.05, x, -0.62, 0.18, 8, 0.05));
      break;
    case "carpenter":
      for (let i = 0; i < 6; i++) out.push(box(i % 3 ? "wEnd" : "wSawn", 0.1, 0.05, 0.6 + (rng() - 0.5) * 0.14, -0.32 + i * 0.13, -0.38, 0));
      out.push(box("wSawn", 0.66, 0.2, 0.07, 0, -0.6, 0.3), ...[-0.27, 0.27].map((x) => box("wTimber", 0.06, 0.16, 0.3, x, -0.6, 0)));
      out.push(box("wIronHi", 0.3, 0.02, 0.09, 0.05, -0.6, 0.37));
      break;
    case "ropewalk":
      for (const z of [0.3, 0.46, 0.62]) out.push(rod([-0.44, -0.58, z], [0.44, -0.58, z], 0.025, 0.025, "wRope", 5));
      for (const x of [-0.42, 0.42]) out.push(box("wTimber", 0.06, 0.06, 0.66, x, -0.58, 0));
      for (const x of [-0.18, 0.2]) out.push(cyl("wRope", 0.14, 0.1, x, -0.62, 0, 9, 0.11), cyl("wPit", 0.05, 0.012, x, -0.62, 0.1, 8));
      break;
    case "stonecutter":
      out.push(box("stonePale", 0.3, 0.2, 0.2, -0.24, -0.62, 0), box("stonePale", 0.3, 0.2, 0.2, 0.1, -0.62, 0), box("stoneMid", 0.3, 0.2, 0.18, -0.08, -0.62, 0.2), box("stoneMid", 0.18, 0.18, 0.16, 0.34, -0.6, 0));
      break;
    case "engraver":
      ["clothRed", "clothBlue", "clothOchre"].forEach((c, i) => out.push(box("linen", 0.22, 0.04, 0.34, -0.26 + i * 0.26, y - 0.04, 0.3), box(c, 0.13, 0.05, 0.2, -0.26 + i * 0.26, y - 0.04, 0.37)));
      for (const [x, c] of [[-0.25, "clothRed"], [0, "clothOchre"], [0.25, "clothBlue"]] as const) out.push(cyl("wicker", 0.09, 0.14, x, -0.62, 0, 8, 0.11), cyl(c, 0.09, 0.02, x, -0.62, 0.14, 8));
      break;
    case "grinder":
      out.push(...wheel(-0.14, -0.6, 0.3, 0.3, "stonePale", "stoneMid", { thick: 0.1, spokes: 4 }), sack("fibre", 0.24, -0.6, 0, 0.2, rng), sack("fibre", 0.36, -0.64, 0, 0.15, rng));
      break;
    default:
      out.push(...barrel(-0.24, -0.62, 0.34, 0.14), ...barrel(0.08, -0.62, 0.34, 0.14), ...barrel(-0.08, -0.62, 0.3, 0.12).map((p) => ({ ...p, pos: [p.pos![0], p.pos![1], p.pos![2] + 0.34] as [number, number, number] })), ...heap(["tar"], 0.34, -0.6, 0.1, 0.08, 4, 0.1, 0.1, rng));
  }
  return out;
}

/** The house's roof in the trade's tint; in a notch it starts at the eave's height, as its neighbours do. */
function roof(params: ParamTree, shape: TileShape, height: number, seed: number, relief: number, role: string): Primitive[] {
  const prims = roofPrims(sub(params, "roof"), shape, height, seed, relief);
  const notch = shape.notches.length > 0 && !shape.sides.some(isOuter);
  const tree = sub(params, "roof"), lift = pick(tree.pitch, subRng(seed, "n"), 1) * pick(tree.eave, subRng(seed, "n"), 0.06);
  return prims.map((p) => {
    if (p.role !== "roof") return p;
    if (!notch || p.shape !== "hull") return { ...p, role };
    const planes = (p as HullPrim).planes.map(([a, b, c, d]) => [a, b, c, c === 1 && (a || b) ? d + lift : d] as [number, number, number, number]);
    return { ...p, role, planes };
  });
}

/** One worker's lodge: a small house of its own on its tile, bench and aprons at its door. */
function lodge(params: ParamTree, v: number, ctx: KitContext): Primitive[] {
  const w = wallParams(sub(params, "wall"), subRng(ctx.seed, "wall"));
  const all = { layer: "H", sides: ["out", "out", "out", "out"], notches: [] } as unknown as TileShape;
  const home: Primitive[] = [];
  for (let s = 0; s < 4; s++) home.push(...wallAlongN(w, 1.05, s === 0 || s === 2, subRng(ctx.seed, `w${s}`)).map((p) => turnPrim(p, s)));
  home.push(...roof(params, all, 1.05, ctx.seed, w.relief, "roof"));
  const apron = ["clothRed", "clothOchre", "clothBlue"][v];
  return [
    ...grown(home, 0.74),
    box("wSawn", 0.34, 0.1, 0.05, -0.24, -0.45, 0.13), ...[-0.37, -0.11].map((x) => box("wTimber", 0.04, 0.08, 0.13, x, -0.45, 0)),
    box("post", 0.04, 0.04, 0.5, 0.34, -0.43, 0), box(apron, 0.14, 0.03, 0.24, 0.3, -0.45, 0.18),
  ];
}

export function craftCell(params: ParamTree, shape: TileShape, ctx: KitContext, v: number, rng: Rng): Primitive[] {
  const kind = String(params.kind);
  if (kind === "worker") return lodge(params, v, ctx);
  const w = wallParams(sub(params, "wall"), subRng(ctx.seed, "wall"));
  const height = 1, out: Primitive[] = [];
  const outer = [0, 1, 2, 3].filter((s) => isOuter(shape.sides[s]));
  const wallRole = (p: Primitive) => (p.role === "wall" ? { ...p, role: `wall_${kind}` } : p);
  const plainWall = (s: number, more: Partial<typeof w> = {}, door = false) =>
    wallAlongN({ ...w, ...more }, height, door || shape.sides[s] === "door", subRng(ctx.seed, `windows${s}`)).map((p) => turnPrim(wallRole(p), s));
  // the quarter turns that bring sides 3 and 0, where the corner is drawn, onto two outside sides
  const q = [0, 1, 2, 3].find((s) => outer.includes(s) && outer.includes((s + 3) % 4)) ?? (outer[0] ?? 0);
  if (params.sign === true) {
    out.push(box("base", 1, 1, 0.02, 0, 0, 0));
    // the corner is open: posts and beams carry the roof, the inner sides close the rooms behind
    for (let s = 0; s < 4; s++) {
      if (!outer.includes(s)) out.push(...plainWall(s, { windows: 0, details: 0 }));
      else out.push(turnPrim(box("post", 1, 0.09, 0.09, 0, -0.46, height - 0.09), s));
    }
    for (const [x, y] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) out.push(box("post", 0.09, 0.09, height, x, y, 0));
    out.push(...[...works(kind, rng, ctx), ...emblem(kind)].map((p) => turnPrim(p, q)));
  } else {
    // the plain look has a door: on the first side it shows the camera, else its first
    const door = v === 1 && kind !== "base" ? (outer.includes(0) ? 0 : outer.includes(3) ? 3 : outer[0]) : -1;
    for (const s of outer) {
      // two looks in three open the wall to the trade; the third is the house's
      if (kind === "base" || shape.sides[s] === "door" || v === 1) out.push(...plainWall(s, {}, s === door));
      else out.push(...opening(kind, rng).map((p) => turnPrim(p, s)));
    }
  }
  out.push(...roof(params, shape, height, ctx.seed, w.relief, kind === "base" ? "roof" : `roof_${kind}`));
  return out;
}

/** The house's timber colours, and for each trade its walls and its roof. */
const WALLS = { base: "#b98a5a", carpenter: "#b98a5a", ropewalk: "#c9a273", loom: "#c9a273", engraver: "#c2a477", grinder: "#b59a72", stonecutter: "#918b80", kiln: "#857b72", smelter: "#6f6b68", tarpit: "#6a5240" };
const ROOFS = { carpenter: "#9c5a30", ropewalk: "#a8873c", stonecutter: "#7b7570", engraver: "#8a434c", loom: "#56687c", kiln: "#6e3428", grinder: "#a0916c", tarpit: "#4a3b33", smelter: "#46464e" };

export const CRAFT_HOUSE_DEFAULTS: ParamTree = { ...HOUSE_DEFAULTS, sign: false, wall: { ...(HOUSE_DEFAULTS.wall as ParamTree), panels: [2, 3], seam: 0.02, windows: [0.3, 0.6], details: [0.3, 0.6] }, roof: { ...(HOUSE_DEFAULTS.roof as ParamTree), pitch: 1, cap: 0.5, eave: 0.06 } };

export const CRAFT_HOUSE_PALETTE: Record<string, string> = {
  ...hameau.palette,
  ...house.palette,
  wall: "#b98a5a", base: "#5b4330", band: "#7a5636", trim: "#8c6844", post: "#6e5035", pipe: "#7d6a58", glass: "#34404a", door: "#4a2f1c", roof: "#9c4f34", roofBase: "#6e5035",
  clothRed: "#b4483a", clothBlue: "#4f7396", clothOchre: "#c9a24a", stonePale: "#b9b4a8", stoneMid: "#8f8a80", kilnBrick: "#5a2e26", kilnBrickB: "#4a2a24", tarSmoke: "#55504c",
  ...Object.fromEntries(Object.entries(WALLS).map(([k, c]) => [`wall_${k}`, c])),
  ...Object.fromEntries(Object.entries(ROOFS).map(([k, c]) => [`roof_${k}`, c])),
};
