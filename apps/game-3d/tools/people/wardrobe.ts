/**
 * The naked base (torso, legs, decent underwear) and the second wardrobe, cut from the body like the first pieces
 * (garments.ts). Every piece follows the skeleton, so it fits every body shape.
 */
import type { Model, Primitive } from "./gltf.ts";
import { hung, layer, trim, type Vertex } from "./garments.ts";
import type * as THREE from "three";

export interface Sewing {
  garment(name: string, material: string, mesh: Primitive, budget: number): unknown;
  /** The thickened skin the clothes are cut from. */
  flesh: Primitive;
  /** The skin of the pack, before thickening. */
  skin: Primitive;
  skeleton: Model;
  at(name: string): THREE.Vector3;
  /** The torn edge. */
  tear(a: number): number;
}

/** Lower garments fit round the hips, not round the hands hanging beside them. */
const HIPS = 0.23;

export function wardrobe({ garment, flesh, skeleton, at, tear }: Sewing): void {
  const waist = at("pelvis").y + 0.1, knee = at("calf_l").y, ankle = at("foot_l").y, neck = at("neck_01").y;
  const trunk = (v: Vertex) => /^(spine|pelvis|clavicle)/.test(v.joint);
  const cut = (inside: (v: Vertex) => boolean, out: number, smooth = 0) => layer(flesh, skeleton, inside, () => out, smooth);
  const lower = /^(pelvis|thigh|calf)/;

  // the naked base
  garment("torso", "skin", layer(flesh, skeleton, (v) => trunk(v) && v.y < neck + 0.05, () => 0, 0, true), 1400);
  garment("legs", "skin", layer(flesh, skeleton, (v) => /^(pelvis|thigh|calf|foot|ball)/.test(v.joint) && v.y < waist + 0.05, () => 0, 0, true), 1600);
  garment("shorts", "cloth", cut((v) => lower.test(v.joint) && v.y < waist && v.y > (waist + knee) / 2 + 0.03, 0.012), 500);
  garment("bandeau", "cloth", cut((v) => trunk(v) && v.y < neck - 0.11 && v.y > neck - 0.38, 0.024), 600);

  // torsos
  garment("vest", "cloth", cut((v) => trunk(v) && v.y > waist - 0.1 && v.y < neck - 0.03 + Math.abs(v.x) * 0.1 &&
    Math.abs(v.x) < 0.2 + Math.max(0, neck - 0.2 - v.y), 0.05, 14), 1600);
  garment("coat", "fur", layer(flesh, skeleton, (v) => (trunk(v) && v.y > waist - 0.14 && v.y < neck + 0.02) ||
    (/^(upperarm|lowerarm|clavicle|spine_03)/.test(v.joint) && Math.abs(v.x) < Math.abs(at("hand_l").x) - 0.1 - tear(v.y + v.z) && v.y > 1),
    (v) => 0.055 + 0.014 * Math.sin(v.x * 90) * Math.sin(v.y * 75 + v.z * 60), 10), 2200);

  // lower parts
  garment("kilt", "cloth", hung([flesh], skeleton, waist + 0.02, knee + 0.1, -Math.PI, Math.PI, 0.05, 0.03, HIPS), 600);
  garment("longskirt", "cloth", hung([flesh], skeleton, waist + 0.03, ankle + 0.2, -Math.PI, Math.PI, 0.055, 0.02, HIPS), 700);
  garment("robe", "cloth", hung([flesh], skeleton, waist + 0.05, ankle + 0.03, -Math.PI, Math.PI, 0.06, 0, HIPS), 700);
  garment("loincloth", "cloth", hung([flesh], skeleton, waist, knee + 0.04, -0.65, 0.65, 0.05, 0.04, HIPS), 200);

  // overs
  garment("apron_long", "cloth", hung([flesh], skeleton, waist + 0.02, ankle + 0.17, -0.95, 0.95, 0.085, 0.015, HIPS), 300);
  garment("bib", "cloth", cut((v) => trunk(v) && v.z > 0.03 && v.y > waist - 0.03 && v.y < neck - 0.1 && Math.abs(v.x) < 0.16, 0.06, 14), 500);
  garment("cape", "cloth", hung([flesh], skeleton, neck - 0.07, knee - 0.05, Math.PI * 0.55, Math.PI * 1.45, 0.07, 0.06), 600);
  garment("poncho", "cloth", hung([flesh], skeleton, neck - 0.05, waist - 0.02, -Math.PI, Math.PI, 0.055, 0.07), 700);

  // the top of a shirt: over the shoulders and the chest up to the neck, open in a narrow V
  garment("yoke", "cloth", layer(flesh, skeleton, (v) => /^(spine_03|clavicle|upperarm|neck)/.test(v.joint) && v.y > neck - 0.17 && v.y < neck + 0.015 &&
    Math.abs(v.x) < 0.3 && !(v.z > 0 && Math.abs(v.x) < (v.y - neck + 0.1) * 0.4), () => 0.042, 4), 700);
  // shirt sleeves rolled up to under the elbow (a thick roll at the end), and the shaft of a tall boot
  const elbow = Math.abs(at("lowerarm_l").x), shoulder = Math.abs(at("upperarm_l").x), roll = elbow + 0.05;
  garment("rolled_sleeves", "cloth", layer(flesh, skeleton, (v) => /^(upperarm|lowerarm|clavicle)_/.test(v.joint) && Math.abs(v.x) > shoulder - 0.07 && Math.abs(v.x) < roll + 0.03 && v.y > 1,
    (v) => 0.042 + 0.022 * Math.max(0, 1 - Math.abs(Math.abs(v.x) - roll + 0.02) / 0.06), 3), 900);
  garment("boot_shaft", "cloth", layer(flesh, skeleton, (v) => /^(calf|foot)_/.test(v.joint) && v.y > ankle - 0.01 && v.y < ankle + (knee - ankle) * 0.72,
    (v) => 0.03 + (v.y > ankle + (knee - ankle) * 0.6 ? 0.018 : 0), 4), 700);

  // skirts in layers, open robe, short apron, shoulder cape and stole, each with its sewn edge
  // the shirt: whole cloth, no torn hem, the sleeves to above the elbow
  const sx = Math.abs(at("upperarm_l").x), ex = Math.abs(at("lowerarm_l").x);
  garment("shirt", "cloth", layer(flesh, skeleton, (v) => (/^(spine|pelvis|clavicle)/.test(v.joint) && v.y > waist - 0.06 && v.y < neck + 0.005 && !(v.z > 0 && Math.abs(v.x) < (v.y - neck + 0.09) * 0.4)) ||
    (/^(upperarm|clavicle|spine_03)/.test(v.joint) && Math.abs(v.x) < sx + (ex - sx) * 0.7 && v.y > 1), () => 0.036, 8), 2200);
  // skirts that fall from the waist along the legs, in a few deep folds
  const fall = (name: string, bottom: number, from: number, to: number, out: number, deep: number) =>
    hung([flesh], skeleton, waist + 0.02, bottom, from, to, out, 0.012, HIPS - 0.02, deep, 9);
  const edged = (name: string, mesh: Primitive, budget: number) => {
    garment(name, "cloth", mesh, budget);
    garment(`${name}_hem`, "cloth", trim(mesh), 200);
  };
  edged("underskirt", fall("underskirt", knee - 0.02, -Math.PI, Math.PI, 0.026, 0.02), 600);
  edged("overskirt", hung([flesh], skeleton, waist + 0.04, (waist + knee) / 2 - 0.03, -Math.PI, Math.PI, 0.062, 0.07, HIPS), 600);
  edged("open_robe", fall("open_robe", ankle + 0.14, 0.42, Math.PI * 2 - 0.42, 0.038, 0.022), 700);
  edged("apron_knee", fall("apron_knee", knee - 0.01, -0.8, 0.8, 0.058, 0.01), 300);
  edged("capelet", hung([flesh], skeleton, neck - 0.035, neck - 0.23, -Math.PI, Math.PI, 0.062, 0.035), 700);
  edged("full_skirt", fall("full_skirt", ankle + 0.2, -Math.PI, Math.PI, 0.03, 0.028), 700);
  for (const [name, side] of [["stole_l", 1], ["stole_r", -1]] as const) {
    edged(name, hung([flesh], skeleton, neck - 0.1, knee + 0.06, side * 0.24 - 0.13, side * 0.24 + 0.13, 0.105, 0.012, HIPS), 100);
  }
}
