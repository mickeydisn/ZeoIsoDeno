/**
 * What the survivor straps on the suit: brown harness, chest box and its two ribbed hoses, belt with pouches and a
 * knife, ribbed collar ring, strapped boots, canvas pack with two bottles, the helmet hung at the pack, a fur mend.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { slab, type Spot, v } from "./suitSew.ts";
import { BROWN, DARK, GREY, RUST, type SuitBody, trunk } from "./survivorSuit.ts";
import { helmet } from "./survivorHelmet.ts";

const CANVAS = 0xa89670, BOX = 0xcfc6ae;

export function survivorKit(body: SuitBody, lod: number): void {
  const { sew, rest, waist } = body, neck = rest("neck_01").y;
  harness(body);
  belt(body);
  chest(body);
  pack(body, lod);
  // the collar: a ribbed ring around the neck, the rust line below it
  const collar = (y: number, radius: number, thick: number, tile: "steel" | "leather", tint: number) => {
    const g = new THREE.TorusGeometry(radius, thick, 8, 24).rotateX(Math.PI / 2 + 0.1).scale(1, 1, 0.9).translate(0, y, -0.008);
    sew.add(g, tile, tint, sew.hit(v(0, neck - 0.04, 0), v(0, 0, -1)).i, 8);
  };
  collar(neck + 0.012, 0.096, 0.02, "steel", 0xb8b6a8);
  collar(neck - 0.012, 0.11, 0.017, "leather", RUST);
  // two straps and a buckle on each boot, a turned top
  for (const side of ["l", "r"]) {
    const foot = rest(`foot_${side}`), knee = rest(`calf_${side}`);
    const ring = (y: number, high: number, tile: "leather" | "straps", tint: number, lift: number) =>
      sew.laid(18, 2, (u, w) => [v(knee.x, y + (w - 0.5) * high, foot.z + 0.01), v(Math.sin(u * Math.PI * 2), 0, Math.cos(u * Math.PI * 2))],
        (_, w) => w === 0.5 ? lift : lift * 0.3, tile, tint, 8);
    ring(foot.y + 0.19, 0.06, "leather", BROWN, 0.02);
    ring(foot.y + 0.11, 0.034, "leather", DARK, 0.024);
    sew.fix(slab(0.04, 0.034, 0.016, 0.006, 0.004), [v(knee.x, foot.y + 0.11, foot.z), v(0, 0, 1)], "steel", 0xc0b090, -0.02);
  }
  // a piece of fur sewn over the left shoulder
  const shoulder = rest("upperarm_l"), elbow = rest("lowerarm_l");
  sew.pad((u, w) => {
    const a = -1.5 + 1.5 * w + 0.12 * Math.sin(u * 23);
    return [shoulder.clone().lerp(elbow, -0.22 + 0.5 * u + 0.05 * Math.sin(w * 19)), v(0, Math.cos(a), Math.sin(a))];
  }, 0.03, "fur", 0x8a6c4c, 0, 0.012);
}

/** Two straps from the belt over the shoulders to the back, a band across the chest under the box. */
function harness({ sew, rest, waist }: SuitBody): void {
  const neck = rest("neck_01").y, top = neck - 0.16;
  for (const k of [1, -1]) {
    const x = 0.105 * k, front = v(0, 0, 1), back = v(0, 0, -1);
    const path: Spot[] = [
      [v(x * 0.8, waist, 0), front], [v(x, waist + 0.16, 0), front], [v(x * 1.05, top, 0), front],
      [v(x * 1.1, top, 0), v(0, 0.75, 0.66)], [v(x * 1.15, top, -0.01), v(0, 1, 0)], [v(x * 1.1, top, -0.02), v(0, 0.75, -0.66)],
      [v(x, top, 0), back], [v(x * 0.8, waist + 0.05, 0), back],
    ];
    sew.strap(path, 0.036, "leather", BROWN, 0.015, 40);
    sew.fix(slab(0.05, 0.04, 0.02, 0.008, 0.005), [v(x * 1.03, top - 0.015, 0), front], "steel", 0xb8a684, -0.012);
  }
}

function belt({ sew, waist }: SuitBody): void {
  const y = waist - 0.008;
  sew.laid(36, 2, (u, w) => trunk(y + (w - 0.5) * 0.062, u * Math.PI * 2), (_, w) => w === 0.5 ? 0.022 : 0.014, "leather", DARK, 8);
  sew.fix(slab(0.085, 0.062, 0.022, 0.012, 0.006), trunk(y, 0), "steel", 0xc2b496, -0.018);
  sew.fix(slab(0.042, 0.028, 0.012, 0.006, 0.003), trunk(y, 0), "leather", DARK, -0.036);
  // pouches on the hips, each with its flap and button
  for (const [a, wide, high] of [[1.0, 0.085, 0.1], [-1.05, 0.08, 0.092], [2.25, 0.095, 0.1], [-2.3, 0.085, 0.095]]) {
    const spot = trunk(y - 0.028, a);
    const h = sew.fix(slab(wide, high, 0.052, 0.022, 0.014), spot, "leather", BROWN, -0.006);
    sew.fix(slab(wide + 0.012, high * 0.45, 0.064, 0.02, 0.012).translate(0, high * 0.3, 0), spot, "leather", 0x9c6c44, -0.006, h);
    sew.fix(new THREE.SphereGeometry(0.011, 8, 6).translate(0, high * 0.14, 0.064), spot, "steel", 0xd0c0a0, -0.006, h);
  }
  // the knife in its sheath on the right hip, hanging from a loop
  const spot = trunk(y - 0.03, -0.5);
  const h = sew.fix(slab(0.048, 0.15, 0.034, 0.02).translate(0, -0.08, 0), spot, "leather", DARK, -0.02);
  sew.fix(new THREE.CylinderGeometry(0.015, 0.017, 0.085, 8).translate(0, 0.03, 0.02), spot, "wood", 0x8a6a48, -0.02, h);
  sew.fix(slab(0.062, 0.018, 0.042, 0.006, 0.004).translate(0, -0.012, 0), spot, "steel", 0xb0b4b8, -0.02, h);
}

/** The box on the chest (dial, switches, lamp) and the two ribbed hoses down to the belt. */
function chest({ sew, rest, waist }: SuitBody): void {
  const neck = rest("neck_01").y, y = neck - 0.165, spot = trunk(y, 0);
  const h = sew.fix(slab(0.17, 0.125, 0.06, 0.018, 0.012), spot, "plain", BOX, 0.008);
  const on = (g: THREE.BufferGeometry, x: number, dy: number, z: number, tile: "steel" | "leather" | "plain", tint: number) =>
    sew.fix(g.translate(x, dy, z), spot, tile, tint, 0.008, h);
  const disc = (r: number, deep: number) => new THREE.CylinderGeometry(r, r, deep, 16).rotateX(Math.PI / 2);
  on(disc(0.034, 0.012), -0.036, 0.008, 0.062, "steel", 0x70727a);
  on(disc(0.025, 0.006), -0.036, 0.008, 0.07, "plain", 0xe8ddb8);
  on(new THREE.BoxGeometry(0.005, 0.024, 0.004).translate(0, 0.009, 0).rotateZ(-0.8), -0.036, 0.008, 0.075, "leather", 0x40201a);
  on(disc(0.012, 0.016), 0.028, 0.028, 0.062, "plain", RUST);
  on(disc(0.012, 0.016), 0.058, 0.028, 0.062, "steel", 0x70727a);
  for (let i = 0; i < 3; i++) on(new THREE.BoxGeometry(0.055, 0.009, 0.008), 0.042, -0.008 - i * 0.018, 0.061, "leather", DARK);
  for (const k of [1, -1]) {
    const at = (x: number, dy: number, a: number, lift: number) => {
      const s = trunk(y + dy, a), p = sew.hit(...s).p.addScaledVector(s[1], lift);
      return x ? v(x * k, p.y, p.z) : p;
    };
    const plug = v(0.06 * k, y - 0.06, h.p.z + 0.02);
    sew.hose([plug, at(0.085, -0.115, 0.5 * k, 0.05), at(0, -0.14, 0.95 * k, 0.04), at(0, waist - y + 0.035, 1.55 * k, 0.012)], 0.019, "leather", 0x8c7458, 13);
    on(disc(0.023, 0.02).rotateX(Math.PI / 2), 0.06 * k, -0.062, 0.032, "steel", GREY);
  }
}

/** The pack of worn canvas on the back, its flap and straps, two bottles, a bedroll, the helmet hung at its side. */
function pack(body: SuitBody, lod: number): void {
  const { sew, rest, waist } = body, neck = rest("neck_01").y, y = neck - 0.19;
  const spot: Spot = [v(0, y, -0.012), v(0, 0, -1)], h = sew.hit(...spot);
  // built facing +z, `fix` turns it to the back
  const on = (g: THREE.BufferGeometry, x: number, dy: number, z: number, tile: "steel" | "leather" | "wrap" | "fur" | "plain", tint: number) =>
    sew.fix(g.translate(x, dy, z), spot, tile, tint, 0.022, h);
  on(slab(0.25, 0.33, 0.14, 0.055, 0.035), 0, 0, 0, "wrap", CANVAS);
  on(slab(0.262, 0.135, 0.03, 0.05, 0.012), 0, 0.103, 0.128, "wrap", 0x96825c);
  on(slab(0.17, 0.12, 0.045, 0.03, 0.016), 0, -0.078, 0.128, "wrap", 0x9c8862);
  for (const x of [-0.055, 0.055]) {
    on(slab(0.026, 0.15, 0.016, 0.006, 0.004), x, 0.02, 0.152, "leather", BROWN);
    on(slab(0.038, 0.03, 0.014, 0.006, 0.004), x, -0.02, 0.165, "steel", 0xb8a684);
  }
  // the bedroll on top, tied twice
  const roll = () => new THREE.CylinderGeometry(0.052, 0.052, 0.3, 14).rotateZ(Math.PI / 2);
  on(roll(), 0, 0.2, 0.065, "fur", 0x8c7052);
  for (const x of [-0.085, 0.085]) on(new THREE.TorusGeometry(0.054, 0.009, 6, 16).rotateY(Math.PI / 2), x, 0.2, 0.065, "leather", BROWN);
  const bottle = () => new THREE.LatheGeometry([[0, -0.11], [0.033, -0.108], [0.038, -0.09], [0.038, 0.07], [0.03, 0.095], [0.014, 0.105], [0.014, 0.12], [0, 0.122]].map(([a, b]) => new THREE.Vector2(a, b)), 12);
  for (const x of [-0.155, 0.155]) {
    on(bottle(), x, -0.04, 0.075, "plain", 0xb9bcae);
    on(new THREE.CylinderGeometry(0.017, 0.017, 0.024, 10), x, 0.075, 0.075, "steel", 0x8a8c90);
    for (const dy of [-0.09, 0.0]) on(new THREE.TorusGeometry(0.04, 0.008, 6, 16).rotateX(Math.PI / 2), x, dy, 0.075, "leather", BROWN);
  }
  // the helmet hung low at the back, under the left side of the pack, by a strap
  if (lod < 2) {
    for (const piece of helmet(0.105)) on(piece.g.rotateY(-0.7).rotateZ(-0.35), -0.11, -0.235, 0.085, piece.tile, piece.tint);
    on(slab(0.022, 0.1, 0.012, 0.004, 0.003), -0.11, -0.13, 0.135, "leather", BROWN);
  }
}
