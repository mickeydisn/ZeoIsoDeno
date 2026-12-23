/** The garments that are lofted (garb.ts), each one closed piece with a readable edge. In the rest pose. */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Tile } from "./atlas.ts";
import { type Cloth, cloth, type Flesh, geometry, nearest, point, reachOut, type Ring, tube, weave } from "./garb.ts";

export interface Garb {
  g: THREE.BufferGeometry;
  tile: Tile;
  tint: number;
}

export interface Fitting {
  body: Flesh[];
  rest(joint: string): THREE.Vector3;
  /** The head and its hair: what a scarf lies on. */
  skull: Flesh[];
  /** Number of the joint in the skeleton. */
  joint(name: string): number;
  /** The colour of the shirt when a vest or a coat covers it: they then draw its front themselves. */
  under?: number;
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const shade = (hex: number, k: number) => new THREE.Color(hex).multiplyScalar(k).getHex();
const piece = (c: Cloth, tile: Tile, tint: number): Garb => ({ g: geometry(c), tile, tint });
const flat = (g: Garb): Garb => (g.g.userData.flat = true, g);
const only = (body: Flesh[], joints: RegExp, side = 0) => body.filter((f) => joints.test(f.joint) && f.p.x * side >= 0);

/** Shoulders that slope: the farther from the neck, the lower a trunk may rise, so it never ends in a flat shelf. */
function slope(c: Cloth, f: Fitting): Cloth {
  const neck = f.rest("neck_01");
  for (let i = 0; i < c.p.length; i += 3) {
    // sideways and behind only: the front of the chest stays covered up to the collar
    const far = Math.hypot(c.p[i], Math.min(0, c.p[i + 2] - neck.z));
    c.p[i + 1] = Math.min(c.p[i + 1], neck.y - Math.max(0, far - 0.09));
  }
  return c;
}

/** A flat band along a line, lying on the body: hems, collars, straps. */
function band(f: Fitting, line: THREE.Vector3[], across: THREE.Vector3, tile: Tile, tint: number): Garb {
  const c = cloth(), steps = 24, curve = new THREE.CatmullRomCurve3(line);
  for (let i = 0; i <= steps; i++) {
    const at = curve.getPoint(i / steps), skin = nearest(f.body, at);
    for (const s of [-0.5, 0.5]) point(c, at.clone().addScaledVector(across, s), skin);
  }
  weave(c, steps + 1, 2);
  return flat(piece(c, tile, tint));
}

/** How far the front (`way` = 1) or the back (-1) of the body comes at (x, y). */
function front(f: Fitting, x: number, y: number, way = 1): number {
  return reachOut(f.body, v(x, y, 0), "y", v(0, 0, way), 0.045).far;
}

/**
 * The shirt. Under a vest or a coat only its sleeves and its collar are made: two layers of cloth round the same trunk
 * would pierce each other in pale plates.
 */
function shirt(f: Fitting, tint: number): Garb[] {
  const pelvis = f.rest("pelvis"), neck = f.rest("neck_01"), arm = f.rest("upperarm_l"), elbow = f.rest("lowerarm_l");
  const sx = Math.abs(arm.x), ex = Math.abs(elbow.x);
  const trunk = f.body.filter((b) => /^(pelvis|spine|clavicle|neck)/.test(b.joint) || (/^upperarm/.test(b.joint) && Math.abs(b.p.x) < sx + 0.02));
  const collar: Ring[] = [{ centre: v(0, neck.y + 0.012, neck.z + 0.005), out: 0, round: 0.092 }, { centre: v(0, neck.y + 0.045, neck.z + 0.012), out: 0, round: 0.074 }];
  const list: Garb[] = [];
  if (f.under === undefined) {
    const low = pelvis.y + 0.02, high = neck.y - 0.02;
    const rings: Ring[] = [...Array(14)].map((_, i) => ({ centre: v(0, lerp(low, high, i / 13), neck.z), out: 0.007, fold: 0.006 * (1 - i / 13) }));
    list.push(piece(slope(tube(trunk, "y", [...rings, ...collar], 24, 7), f), "cotton", tint));
  } else list.push(piece(tube(trunk, "y", [{ centre: v(0, neck.y - 0.02, neck.z), out: 0, round: 0.1 }, ...collar], 24, 1), "cotton", shade(tint, 1.06)));
  for (const side of [1, -1]) {
    const arms = only(f.body, /^(upperarm|lowerarm)/, side);
    const at = (x: number, out: number, fold = 0.007): Ring => {
      const t = THREE.MathUtils.clamp((x - sx) / (ex - sx), 0, 1);
      return { centre: v(side * x, lerp(arm.y, elbow.y, t), lerp(arm.z, elbow.z, t)), out, fold };
    };
    const end = ex + 0.045;
    list.push(piece(tube(arms, "x", [{ ...at(sx - 0.055, 0, 0), round: 0.045 }, at(sx - 0.02, 0.022, 0), ...[0.15, 0.3, 0.45, 0.6, 0.8].map((t) => at(lerp(sx, end - 0.06, t), 0.016 + 0.01 * t)), at(end - 0.05, 0.022)], 14, 4, 0.04), "cotton", tint));
    // the sleeve rolled up: a thick ring of the same cloth, its lower edge dark
    list.push(piece(tube(arms, "x", [at(end - 0.055, 0.018, 0), at(end - 0.045, 0.034, 0.004), at(end - 0.015, 0.036, 0.004), at(end, 0.028, 0.004)], 14, 5, 0.04), "cotton", shade(tint, 0.92)));
    list.push(piece(tube(arms, "x", [at(end - 0.004, 0.03, 0), at(end + 0.01, 0.024, 0), at(end + 0.012, 0.006, 0)], 14, 1, 0.04), "cotton", shade(tint, 0.55)));
  }
  return list;
}

/** Trousers with baggy knees, going into the boots. */
function breeches(f: Fitting, tint: number): Garb[] {
  const pelvis = f.rest("pelvis"), list: Garb[] = [];
  const hips = only(f.body, /^(pelvis|thigh|spine_01)/);
  const seat: Ring[] = [-0.09, -0.04, 0.02, 0.08, 0.11].map((y) => ({ centre: v(0, pelvis.y + y, pelvis.z), out: 0.004 }));
  list.push(piece(tube(hips, "y", seat, 20, 6), "cotton", tint));
  for (const [s, side] of [["l", 1], ["r", -1]] as const) {
    const thigh = f.rest(`thigh_${s}`), knee = f.rest(`calf_${s}`), ankle = f.rest(`foot_${s}`);
    const leg = only(f.body, /^(pelvis|thigh|calf)/, side);
    const bottom = lerp(ankle.y, knee.y, 0.45), top = pelvis.y;
    const rings = [...Array(13)].map((_, i): Ring => {
      const y = lerp(top, bottom, i / 12), over = y > knee.y;
      const t = over ? (thigh.y - y) / (thigh.y - knee.y) : (knee.y - y) / (knee.y - ankle.y);
      const [a, b] = over ? [thigh, knee] : [knee, ankle];
      const bag = Math.exp(-(((y - knee.y + 0.05) / 0.11) ** 2)), spill = Math.exp(-(((y - bottom - 0.035) / 0.035) ** 2));
      return { centre: v(lerp(a.x, b.x, t), y, lerp(a.z, b.z, t)), out: i === 12 ? 0.012 : 0.003 + 0.018 * bag + 0.012 * spill, fold: 0.012 * bag + 0.004 };
    });
    list.push(piece(tube(leg, "y", rings, 16, 4), "cotton", tint));
  }
  return list;
}

/** The leg of the boot, up the calf, with its turned cuff (the foot is the pack's boot). */
function tall_boots(f: Fitting, tint: number): Garb[] {
  const list: Garb[] = [];
  for (const [s, side] of [["l", 1], ["r", -1]] as const) {
    const knee = f.rest(`calf_${s}`), ankle = f.rest(`foot_${s}`), leg = only(f.body, /^(calf|foot)/, side);
    const at = (t: number, out: number, fold = 0): Ring => ({ centre: v(lerp(ankle.x, knee.x, t), lerp(ankle.y, knee.y, t), lerp(ankle.z, knee.z, t)), out, fold });
    list.push(piece(tube(leg, "y", [at(0, 0.02), at(0.12, 0.022, 0.006), at(0.22, 0.02), at(0.34, 0.022, 0.005), at(0.5, 0.018), at(0.56, 0.016)], 14, 5), "leather", tint));
    list.push(piece(tube(leg, "y", [at(0.54, 0.012), at(0.55, 0.022), at(0.63, 0.024), at(0.635, 0.004)], 14, 1), "leather", shade(tint, 1.35)));
  }
  return list;
}

/** A leather glove with a wide cuff. */
function gloves(f: Fitting, tint: number): Garb[] {
  return [["l", 1], ["r", -1]].map(([s, side]) => {
    const hand = f.rest(`hand_${s}`), arm = only(f.body, /^(lowerarm|hand)/, side as number), x = Math.abs(hand.x);
    const at = (d: number, out: number): Ring => ({ centre: v((side as number) * (x + d), hand.y, hand.z), out });
    return piece(tube(arm, "x", [at(-0.11, 0.028), at(-0.095, 0.032), at(-0.02, 0.013), at(0.04, 0.012)], 12, 1, 0.03), "leather", tint);
  });
}

/** The weights of cloth hanging from the hips: the lower it is, the more each side follows its thigh. */
function hanging(f: Fitting, x: number, down: number): { j: number[]; w: number[] } {
  const legs = Math.min(0.85, down * 1.2), side = THREE.MathUtils.smoothstep(x, -0.12, 0.12);
  return { j: [f.joint("pelvis"), f.joint("thigh_l"), f.joint("thigh_r"), 0], w: [(1 - legs) * 255, legs * side * 255, legs * (1 - side) * 255, 0] };
}

/** Rings hung from the waist to `bottom`, widening, in deep folds; `open` leaves the front free (a coat). */
function fall(f: Fitting, bottom: number, out: number, flare: number, open: number, tint: number): Garb {
  const pelvis = f.rest("pelvis"), top = pelvis.y + 0.1, rows = 10, around = 32;
  const trunk = only(f.body, /^(pelvis|thigh|spine_01|calf)/);
  const c = cloth(), widest = new Array(around + 1).fill(0);
  for (let r = 0; r < rows; r++) {
    const down = r / (rows - 1), y = lerp(top, bottom, down);
    for (let s = 0; s <= around; s++) {
      const a = open + (s / around) * (Math.PI * 2 - open * 2), way = v(Math.sin(a), 0, Math.cos(a));
      const under = reachOut(trunk, v(0, y, pelvis.z), "y", way, 0.05).far;
      const far = widest[s] = Math.max(under + out, widest[s] + flare / rows, 0.13);
      const wave = Math.sin(a * 9 + (open ? 0 : 0.7)), at = v(0, y, pelvis.z).addScaledVector(way, far + wave * 0.024 * down);
      point(c, at, hanging(f, at.x, down), 1 + 0.15 * wave * down);
    }
  }
  weave(c, rows, around + 1);
  return piece(c, "cotton", tint);
}

/** A long full skirt and its darker hem. */
function skirt(f: Fitting, tint: number): Garb[] {
  const bottom = f.rest("foot_l").y + 0.17;
  return [fall(f, bottom, 0.02, 0.1, 0, tint), fall(f, bottom + 0.001, 0.02, 0.1, 0, tint)].map((g, i) => i ? hemOf(g, shade(tint, 0.7)) : g);
}

/** The last row of a hung cloth, standing out a little. */
function hemOf(g: Garb, tint: number, columns = 33): Garb {
  const h = g.g.clone(), p = h.getAttribute("position") as THREE.BufferAttribute, rows = p.count / columns;
  for (let i = 0; i < columns; i++) {
    const last = (rows - 1) * columns + i, above = last - columns;
    for (let r = 0; r < rows - 2; r++) p.setXYZ(r * columns + i, p.getX(above), p.getY(last) + 0.03, p.getZ(above));
    p.setXYZ(above, p.getX(last) * 1.02, p.getY(last) + 0.03, p.getZ(last) * 1.02);
    p.setXYZ(last, p.getX(last) * 1.02, p.getY(last), p.getZ(last) * 1.02);
    for (let r = 0; r < rows - 2; r++) p.setXYZ(r * columns + i, p.getX(above), p.getY(above), p.getZ(above));
  }
  return { g: h, tile: g.tile, tint };
}

/** A headscarf that follows the skull: down to the brow in front, to the nape behind, knotted there. */
function scarf(f: Fitting, tint: number): Garb[] {
  const head = f.rest("Head"), centre = v(0, head.y + 0.1, head.z + 0.01), rows = 9, around = 24, c = cloth();
  const skin = { j: [f.joint("Head"), 0, 0, 0], w: [255, 0, 0, 0] };
  for (let r = 0; r <= rows; r++) {
    for (let s = 0; s <= around; s++) {
      const a = (s / around) * Math.PI * 2, back = (1 - Math.cos(a)) / 2;
      const phi = (r / rows) * lerp(1.05, 2.35, back), way = v(Math.sin(phi) * Math.sin(a), Math.cos(phi), Math.sin(phi) * Math.cos(a));
      let far = 0.09;
      for (const q of f.skull) {
        const d = q.p.clone().sub(centre), along = d.dot(way);
        if (along > far && along > 0.9 * d.length()) far = along;
      }
      point(c, centre.clone().addScaledVector(way, Math.min(far, 0.13) + 0.01), skin, r === rows ? 0.55 : 1 + 0.06 * Math.sin(a * 5) * (r / rows));
    }
  }
  weave(c, rows + 1, around + 1);
  const list = [piece(c, "cotton", tint)];
  // the knot at the nape and its two tails
  let back = 0.1;
  for (const q of f.skull) if (Math.abs(q.p.y - centre.y + 0.04) < 0.03 && Math.abs(q.p.x) < 0.05) back = Math.max(back, centre.z - q.p.z);
  const z = centre.z - back - 0.02, y = centre.y - 0.07;
  const tails = cloth();
  for (const side of [-1, 1]) {
    for (const p of [v(side * 0.005, y, z), v(side * 0.06, y + 0.01, z), v(side * 0.085, y - 0.24, z - 0.06), v(side * 0.17, y - 0.19, z - 0.05)]) point(tails, p, skin, 0.85);
    weave(tails, 2, 2);
  }
  list.push(piece(tails, "cotton", tint));
  const knot = new THREE.SphereGeometry(0.052, 8, 6).scale(1.4, 0.9, 0.9).translate(0, y, z), n = knot.getAttribute("position").count;
  knot.setAttribute("skinIndex", new THREE.Float32BufferAttribute([...Array(n)].flatMap(() => skin.j), 4));
  knot.setAttribute("skinWeight", new THREE.Float32BufferAttribute([...Array(n)].flatMap(() => skin.w), 4));
  list.push({ g: knot, tile: "plain", tint: shade(tint, 0.85) });
  return list;
}

/**
 * The trunk of a vest or a coat. It takes the place of the shirt: one closed surface, its front in the shirt's colour,
 * a dark hem at the bottom and along both edges of the opening.
 */
function jerkin(f: Fitting, tint: number, tile: Tile): Garb[] {
  const pelvis = f.rest("pelvis"), neck = f.rest("neck_01"), sx = Math.abs(f.rest("upperarm_l").x);
  const trunk = f.body.filter((b) => /^(pelvis|spine|clavicle|neck)/.test(b.joint) || (/^upperarm/.test(b.joint) && Math.abs(b.p.x) < sx + 0.01));
  const around = 28, open = 2, low = pelvis.y + 0.05, high = neck.y - 0.02;
  const rings: Ring[] = [...Array(15)].map((_, i) => ({ centre: v(0, lerp(low, high, i / 14), neck.z), out: 0.016 }));
  rings.push({ centre: v(0, neck.y + 0.008, neck.z), out: 0, round: 0.098 });
  const c = slope(tube(trunk, "y", rings, around, 1), f);
  // the quads of the front columns are the shirt seen in the opening
  const front = (i: number) => {
    const column = Math.min(...c.index.slice(i - i % 3, i - i % 3 + 3).map((n) => n % (around + 1)));
    return column < open || column >= around - open;
  };
  const made = (mine: boolean, tileOf: Tile, colour: number) => piece({ ...c, index: c.index.filter((_, i) => front(i) === mine) }, tileOf, colour);
  const list = [made(false, tile, tint), made(true, "cotton", f.under ?? shade(tint, 1.4))];
  const dark = shade(tint, 0.5), P = c.p, at = (row: number, column: number) => {
    const n = (row * (around + 1) + column) * 3, p = v(P[n], P[n + 1], P[n + 2]);
    return p.add(v(p.x, 0, p.z - neck.z).normalize().multiplyScalar(0.005));
  };
  for (const column of [open, around - open]) list.push(band(f, rings.map((_, row) => at(row, column)), v(0.024, 0, 0), tile, dark));
  list.push(piece(tube(trunk, "y", [{ centre: v(0, low - 0.004, neck.z), out: 0.022 }, { centre: v(0, low + 0.026, neck.z), out: 0.022 }], around, 1), tile, dark));
  return list;
}

/** A sleeveless padded jerkin. */
const vest = (f: Fitting, tint: number): Garb[] => jerkin(f, tint, "weave");

/** A long coat open in front: the trunk, long sleeves, the skirts to the calf. */
function coat(f: Fitting, tint: number): Garb[] {
  const arm = f.rest("upperarm_l"), hand = f.rest("hand_l"), ankle = f.rest("foot_l");
  const list = jerkin(f, tint, "cotton"), bottom = ankle.y + 0.28;
  list.push(fall(f, bottom, 0.022, 0.11, 0.5, tint), hemOf(fall(f, bottom, 0.022, 0.11, 0.5, tint), shade(tint, 0.55)));
  for (const side of [1, -1]) {
    const arms = only(f.body, /^(upperarm|lowerarm)/, side), sx = Math.abs(arm.x), end = Math.abs(hand.x) - 0.05;
    const at = (x: number, out: number, fold = 0.006): Ring => {
      const t = THREE.MathUtils.clamp((x - sx) / (end - sx), 0, 1);
      return { centre: v(side * x, lerp(arm.y, hand.y, t), lerp(arm.z, hand.z, t)), out, fold };
    };
    list.push(piece(tube(arms, "x", [{ ...at(sx - 0.055, 0, 0), round: 0.045 }, at(sx - 0.02, 0.026, 0), ...[0.15, 0.3, 0.45, 0.6, 0.8].map((t) => at(lerp(sx, end - 0.08, t), 0.024)), at(end - 0.06, 0.026)], 14, 4, 0.04), "cotton", tint));
    list.push(piece(tube(arms, "x", [at(end - 0.07, 0.026, 0), at(end - 0.065, 0.042, 0), at(end, 0.042, 0), at(end + 0.004, 0.008, 0)], 14, 1, 0.04), "leather", shade(tint, 0.6)));
  }
  return list;
}

/** A leather apron: bib, two straps with their buckles, and one sheet falling straight in large soft folds. */
function apron(f: Fitting, tint: number, tile: Tile = "leather"): Garb[] {
  const pelvis = f.rest("pelvis"), neck = f.rest("neck_01"), knee = f.rest("calf_l");
  const top = neck.y - 0.13, waist = pelvis.y + 0.08, bottom = knee.y - 0.11;
  const wide = (y: number) => y > waist ? lerp(0.155, 0.105, (y - waist) / (top - waist)) : lerp(0.155, 0.215, (waist - y) / (waist - bottom));
  const rows = 18, columns = 17, c = cloth(), edge: THREE.Vector3[][] = [[], [], []];
  const hips = { j: [f.joint("pelvis"), f.joint("thigh_l"), f.joint("thigh_r"), 0] };
  const hang = new Array(columns).fill(0);
  for (let r = 0; r < rows; r++) {
    const y = lerp(top, bottom, r / (rows - 1)), down = Math.max(0, (waist - y) / (waist - bottom));
    for (let s = 0; s < columns; s++) {
      const u = s / (columns - 1) * 2 - 1, x = u * wide(y);
      // it falls: never back in under the belly or the thighs
      const under = front(f, x, y) + 0.016;
      const z = hang[s] = Math.max(under, hang[s] - (y > waist ? 0.03 : 0.003), 0.04);
      const wave = Math.cos(u * Math.PI * 3.2), deep = 0.022 * down;
      // the sides wrap a little round the hips
      const at = v(x, y, z + wave * deep - (y > waist ? 0.02 : 0.035) * u ** 4);
      const legs = Math.min(0.8, down * 1.2), side = THREE.MathUtils.smoothstep(x, -0.12, 0.12);
      const skin = y > waist ? nearest(f.body, at) : { j: hips.j, w: [(1 - legs) * 255, legs * side * 255, legs * (1 - side) * 255, 0] };
      point(c, at, skin, 1 + 0.16 * wave * down - (tile === "cotton" ? 0.22 * Math.max(0, Math.sin(x * 41 + 1) * Math.sin(y * 27)) : 0));
      if (s === 0 || s === columns - 1) edge[s ? 1 : 0].push(at.clone().add(v(0, 0, 0.006)));
      if (r === rows - 1) edge[2].push(at.clone().add(v(0, 0.012, 0.006)));
    }
  }
  weave(c, rows, columns);
  const list = [piece(c, tile, tint)], dark = shade(tint, 0.66);
  const stitch = (line: THREE.Vector3[], across: THREE.Vector3) => {
    const g = band(f, line, across, tile, dark);
    // the hem swings with the sheet, not with the body nearest to it
    const P = g.g.getAttribute("position"), J = g.g.getAttribute("skinIndex"), W = g.g.getAttribute("skinWeight");
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i);
      if (y > waist) continue;
      const legs = Math.min(0.8, Math.max(0, (waist - y) / (waist - bottom)) * 1.2), side = THREE.MathUtils.smoothstep(P.getX(i), -0.12, 0.12);
      J.setXYZW(i, hips.j[0], hips.j[1], hips.j[2], 0);
      W.setXYZW(i, (1 - legs) * 255, legs * side * 255, legs * (1 - side) * 255, 0);
    }
    list.push(g);
  };
  stitch(edge[0], v(0.022, 0, 0));
  stitch(edge[1], v(0.022, 0, 0));
  stitch(edge[2], v(0, 0.026, 0));
  stitch([v(-wide(top), top, front(f, -wide(top), top) + 0.023), v(0, top, front(f, 0, top) + 0.03), v(wide(top), top, front(f, wide(top), top) + 0.023)], v(0, 0.026, 0));
  // the straps: from the corners of the bib over the shoulders, down the back to the belt
  for (const side of [1, -1]) {
    const x = side * 0.092, high = neck.y - 0.005;
    const corner = v(x, top, front(f, x, top) + 0.028);
    const over = reachOut(f.body, v(x, neck.y - 0.14, neck.z), "x", v(0, 1, 0), 0.03);
    const up = THREE.MathUtils.clamp(neck.y - 0.14 + over.far + 0.012, high - 0.05, high - 0.015);
    list.push(band(f, [corner, v(x, neck.y - 0.05, front(f, x, neck.y - 0.05) + 0.014), v(x, up, neck.z),
      v(x * 0.8, neck.y - 0.09, -front(f, x, neck.y - 0.09, -1) - 0.012), v(-x * 0.7, waist + 0.03, -front(f, -x * 0.7, waist + 0.03, -1) - 0.016)], v(0.038, 0, 0), tile, dark));
    const buckle = new THREE.TorusGeometry(0.024, 0.007, 4, 4).rotateZ(Math.PI / 4).translate(corner.x, corner.y + 0.012, corner.z + 0.012);
    const skin = nearest(f.body, corner), n = buckle.getAttribute("position").count;
    buckle.setAttribute("skinIndex", new THREE.Float32BufferAttribute([...Array(n)].flatMap(() => skin.j), 4));
    buckle.setAttribute("skinWeight", new THREE.Float32BufferAttribute([...Array(n)].flatMap(() => skin.w), 4));
    list.push({ g: buckle, tile: "plain", tint: 0xb0925a });
  }
  return list;
}

const linen_apron = (f: Fitting, tint: number): Garb[] => apron(f, tint, "cotton");

export const GARMENTS = { shirt, breeches, tall_boots, gloves, apron, linen_apron, skirt, scarf, vest, coat };
export type Garment = keyof typeof GARMENTS;
