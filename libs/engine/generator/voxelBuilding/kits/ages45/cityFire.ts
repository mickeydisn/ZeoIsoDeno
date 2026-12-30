/**
 * Age 4, the stone city, second half: glassworks, steelworks, windmill (its sails turn, see MOVING in
 * hameau.ts) and observatory (kit "ages"). All 3 x 3.
 */
import type { Primitive, Vec3 } from "../../../../asset/voxelEnv/types.ts";
import { rock, rod } from "../camp/camp.ts";
import { barrel, box, cyl, ground, heap, post, sack, smoke } from "../drawing/hameauOutils.ts";
import { type AgePiece, hangingLamp, stock, stoneBlock } from "../drawing/ageTools.ts";

/** Glassworks: a round dome furnace with a glowing mouth, a blower's pipe, shelves of blue-green glass. */
const verrerie: AgePiece = (rng, _hr, fill) => {
  const out: Primitive[] = [...ground("earth", 1.44, 1, 1, 505)];
  const fx = -0.55, fy = -0.55;
  out.push(cyl("brickB", 0.78, 0.22, fx, fy, 0, 14));
  out.push({ shape: "lathe", sides: 14, role: "brick", pos: [fx, fy, 0.22], profile: [[0.72, 0], [0.7, 0.35], [0.55, 0.68], [0.3, 0.86], [0.18, 0.9], [0, 0.92]] });
  out.push(cyl("brickPale", 0.19, 0.6, fx, fy - 0.1, 0.95, 10, 0.14), ...smoke(fx, fy - 0.15, 1.6, 3, rng, 0.11));
  out.push(box("cutTop", 0.54, 0.12, 0.52, fx, fy + 0.67, 0.14), box("ember", 0.36, 0.03, 0.34, fx, fy + 0.74, 0.2), { shape: "blob", role: "flame", pos: [fx, fy + 0.76, 0.34], scale: [0.14, 0.05, 0.14], detail: 0, jitter: 0.2, seed: 5 });
  // the pipe with its ball of hot glass, on a rest
  out.push(post(0.05, 0.3, 0.45), rod([0.55, 0.62, 0.42], [-0.35, 0.12, 0.56], 0.025, 0.025, "iron", 6));
  out.push({ shape: "blob", role: "glassHot", pos: [0.62, 0.66, 0.4], scale: [0.17, 0.17, 0.17], detail: 1, jitter: 0.02, seed: 3 });
  // the rack of panes and bottles: the output
  out.push(box("plank", 0.95, 0.62, 0.05, 0.82, -0.75, 0.2));
  for (const x of [0.4, 1.24]) for (const y of [-1.02, -0.48]) out.push(post(x, y, 0.22, 0.03));
  out.push(...stock(fill, 0.52, -0.93, 4, 3, 0.2, 0.18, 1, 0, (x, y, _z, i) => [
    cyl(i % 3 ? "pane" : "paneB", 0.075, 0.18, x, y, 0.25, 8), cyl("paneB", 0.03, 0.1, x, y, 0.43, 6),
  ]));
  out.push(...stock(fill, 0.55, 0.0, 4, 1, 0.22, 0, 1, 0, (x, y) => [box("pane", 0.05, 0.42, 0.5, x, y, 0, 0, 0, 0.25)]));
  out.push(box("woodDark", 0.95, 0.5, 0.07, 0.86, 0.0, 0));
  // sand heap and baskets
  out.push({ shape: "lathe", sides: 10, role: "sand", pos: [-0.85, 0.8, 0], profile: [[0.48, 0], [0.26, 0.22], [0, 0.34]] }, ...barrel(0.0, 1.1), ...barrel(0.34, 1.12, 0.3, 0.13));
  return out;
};

/** Steelworks: a tall iron-banded furnace, two big bellows, a glowing gutter, stacks of blue steel bars. */
const acierie: AgePiece = (rng, _hr, fill) => {
  const out: Primitive[] = [...ground("earth", 1.44, 1, 1, 506)];
  const fx = -0.45, fy = -0.6;
  out.push(...stoneBlock(fx - 0.75, fx + 0.75, fy - 0.65, fy + 0.65, 0.3));
  out.push({ shape: "lathe", sides: 10, role: "sootStone", pos: [fx, fy, 0.3], profile: [[0.6, 0], [0.55, 0.5], [0.4, 1.3], [0.48, 1.45], [0.36, 1.5], [0, 1.5]] });
  for (const [z, r] of [[0.45, 0.6], [0.85, 0.53], [1.25, 0.45]]) out.push(cyl("iron", r, 0.07, fx, fy, z, 10));
  out.push(cyl("ember", 0.32, 0.02, fx, fy, 1.79, 10), { shape: "blob", role: "flame", pos: [fx, fy, 1.9], scale: [0.2, 0.2, 0.28], detail: 0, jitter: 0.3, seed: 9 }, ...smoke(fx - 0.1, fy - 0.1, 2.15, 2, rng, 0.14));
  // the two bellows
  for (const s of [-1, 1]) {
    const y = fy + s * 0.34;
    out.push(box("wood", 0.55, 0.36, 0.06, fx + 1.05, y, 0.34, 0, 0, -0.22), box("hide", 0.42, 0.32, 0.14, fx + 1.08, y, 0.2), box("wood", 0.55, 0.36, 0.06, fx + 1.05, y, 0.16));
    out.push(rod([fx + 0.8, y, 0.25], [fx + 0.5, fy + s * 0.15, 0.35], 0.045, 0.03, "iron", 6));
  }
  // the casting gutter
  out.push(box("clayDark", 0.3, 0.9, 0.12, fx, fy + 1.05, 0), box("glassHot", 0.14, 0.86, 0.02, fx, fy + 1.05, 0.12), box("clayDark", 0.6, 0.3, 0.12, fx, 0.95, 0), box("ember", 0.46, 0.16, 0.02, fx, 0.95, 0.12));
  // the bars: the output
  out.push(...stock(fill, 0.45, 0.3, 3, 4, 0.27, 0.2, 3, 0.09, (x, y, z) => [box("steelBlue", 0.22, 0.14, 0.075, x, y, z), box("steelHi", 0.18, 0.08, 0.008, x, y, z + 0.075)]));
  out.push(...heap(["coal", "coalHi", "coalDark"], -1.05, 0.8, 0.34, 0.34, 12, 0.14, 0.24, rng), box("sootStone", 0.3, 0.18, 0.2, 0.1, 0.45, 0), box("steel", 0.42, 0.16, 0.09, 0.14, 0.45, 0.2));
  return out;
};

/** Where the sails of the windmill turn: the hub, on the south face of the tower (part 1). */
export const MILL_HUB: Vec3 = [-0.2, 0.33, 1.6];

/** Windmill: a white tapered tower, a pointed roof, four big sails of cloth that turn; sacks of flour. */
const moulinVent: AgePiece = (rng, _hr, fill) => {
  const out: Primitive[] = [...ground("earth", 1.44, 1, 1, 507)];
  const tx = -0.2, ty = -0.4, [hx, hy, hz] = MILL_HUB;
  out.push(cyl("stone", 0.75, 0.25, tx, ty, 0, 12, 0.72));
  out.push({ shape: "lathe", sides: 12, role: "plaster", pos: [tx, ty, 0.25], profile: [[0.68, 0], [0.48, 1.45], [0, 1.45]] });
  out.push({ shape: "lathe", sides: 12, role: "tile", pos: [tx, ty, 1.7], profile: [[0.6, 0], [0.34, 0.36], [0, 0.7]] });
  out.push(box("woodDark", 0.3, 0.06, 0.45, tx, ty + 0.66, 0.2), box("glass", 0.14, 0.05, 0.18, tx, ty + 0.56, 1.0));
  // the sails: an axle out of the tower and four cloth wings on their beams
  const sails: Primitive[] = [rod([hx, hy - 0.4, hz], [hx, hy + 0.12, hz], 0.09, 0.09, "woodDark", 8)];
  for (let i = 0; i < 4; i++) {
    const a = 0.6 + (i * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a);
    const at = (r: number, side: number, y = hy + 0.08): Vec3 => [hx + c * r - s * side, y, hz + s * r + c * side];
    sails.push(rod(at(0, 0), at(1.2, 0), 0.04, 0.03, "woodDark", 4), box("paper", 0.86, 0.03, 0.36, at(0.74, 0.17)[0], hy + 0.07, at(0.74, 0.17)[2] - 0.15, 0, 0, 0));
    const p = sails[sails.length - 1] as { pos: Vec3; rot: Vec3 };
    p.pos = at(0.74, 0.17, hy + 0.07);
    p.pos = [p.pos[0] + s * 0.15, p.pos[1], p.pos[2] - c * 0.15];
    p.rot = [0, -a, 0];
    for (const r of [0.4, 0.74, 1.12]) sails.push(rod(at(r, 0, hy + 0.1), at(r, 0.38, hy + 0.1), 0.014, 0.014, "wood", 4));
  }
  out.push(...sails.map((p) => ({ ...p, part: 1 })));
  // sacks of flour: the output
  out.push(...stock(fill, 0.55, 0.55, 3, 3, 0.3, 0.3, 2, 0.17, (x, y, z) => [sack("flour", x, y, z + 0.09, 0.15, rng), box("rope", 0.07, 0.07, 0.04, x, y, z + 0.2)]));
  out.push(cyl("cut", 0.34, 0.1, -1.0, 0.9, 0, 12), cyl("dark", 0.07, 0.02, -1.0, 0.9, 0.1, 8), post(1.25, -1.1, 0.3), ...hangingLamp(1.0, -1.0, 0, 0.9, "flagOchre"));
  return out;
};

/** Observatory: a round stone tower, a great copper dome with its slit and a brass telescope pointing out. */
const observatoire: AgePiece = (rng, _hr, fill) => {
  const out: Primitive[] = [...ground("pave", 1.44, 1, 1, 508)];
  const tx = -0.15, ty = -0.2;
  out.push(cyl("cut", 0.98, 0.95, tx, ty, 0, 16, 0.94), cyl("stoneDark", 1.02, 0.14, tx, ty, 0, 16), cyl("cutTop", 1.04, 0.1, tx, ty, 0.95, 16));
  out.push(box("woodDark", 0.34, 0.08, 0.55, tx, ty + 0.95, 0), box("cutTop", 0.46, 0.1, 0.08, tx, ty + 0.95, 0.55));
  for (const s of [-1, 1]) out.push(box("glass", 0.14, 0.08, 0.28, tx + s * 0.62, ty + 0.72, 0.4, -s * 0.7));
  out.push({ shape: "lathe", sides: 16, role: "verdigris", pos: [tx, ty, 1.05], profile: [[0.86, 0], [0.8, 0.34], [0.62, 0.62], [0.34, 0.8], [0, 0.86]] });
  // the slit: dark strips up and over the dome, facing south-east
  for (let i = 0; i < 6; i++) {
    const t = (i + 0.4) / 6 * 1.45, r = 0.86 * Math.cos(t), z = 1.05 + 0.86 * Math.sin(t);
    out.push(box("dark", 0.24, 0.26, 0.06, tx + r * 0.45, ty + r * 0.9, z - 0.02, -0.46, t - 1.571));
  }
  out.push(rod([tx + 0.15, ty + 0.3, 1.55], [tx + 0.62, ty + 1.02, 2.1], 0.13, 0.15, "brass", 10), rod([tx + 0.62, ty + 1.02, 2.1], [tx + 0.7, ty + 1.14, 2.2], 0.17, 0.17, "woodDark", 10));
  out.push(rod([tx, ty, 1.9], [tx, ty, 2.2], 0.03, 0.02, "brass", 6), rock("brass", tx, ty, 2.24, 0.09, 0.09, 0.09, rng, 0.02, 1));
  // the chart table and the rolled charts: the output
  out.push(box("wood", 0.62, 0.45, 0.32, 1.0, 0.85, 0), box("paper", 0.5, 0.36, 0.02, 1.0, 0.85, 0.32, 0.2), box("ink", 0.2, 0.02, 0.008, 0.98, 0.82, 0.34, 0.7));
  out.push(...stock(fill, -1.3, 0.95, 3, 1, 0.2, 0, 3, 0.1, (x, y, z) => [rod([x, y - 0.18, z + 0.05], [x, y + 0.18, z + 0.05], 0.055, 0.055, "paper", 7), rod([x, y - 0.03, z + 0.05], [x, y + 0.03, z + 0.05], 0.062, 0.062, "bookRed", 7)]));
  return out;
};

export const CITY_FIRE: Record<string, AgePiece> = { verrerie, acierie, moulin_vent: moulinVent, observatoire };
