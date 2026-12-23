/**
 * The naked base (torso, legs, decent underwear) and the second wardrobe, cut from the body like the first pieces
 * (garments.ts). Every piece follows the skeleton, so it fits every body shape.
 */
import type { Model, Primitive } from "./gltf.ts";
import { hung, layer, type Vertex } from "./garments.ts";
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
    Math.abs(v.x) < 0.2 + Math.max(0, neck - 0.2 - v.y), 0.03, 14), 1600);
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
}
