/**
 * What rides the tracks of « La Fonderie »: crates, barrels, sacks, their paint, star and ribbon, the supplies, and the icon of
 * the thing floating above. All instanced and set anew each picture, without making anything.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { Solid } from "./solid.ts";
import { PAINT_HEX, type Parcel, type Supply, type Wrap } from "./types.ts";

export type Items = Record<string, { name: string; color: string; icon?: string }>;
const MOST = 400;
type Shape = Wrap | "tray" | "open" | "pot" | "bottle" | "roll" | "star" | "cross" | "mud" | "splat" | "tie" | "cart" | "pod";
const SUPPLY_LOOK: Record<Supply, [Shape, number]> = {
  crate: ["open", 0xc79a62], barrel: ["open", 0xb0703f], sack: ["open", 0xd9c79a],
  water: ["bottle", 0x6fd0ff], red: ["pot", 0xe2483d], blue: ["pot", 0x3f7fe8], yellow: ["pot", 0xf5c92f], ink: ["bottle", 0x4b3a78], ribbon: ["roll", 0xff6fae],
};
const WHITE = 0xffffff, DARK = 0x77707a;
/** The colour of a dirty parcel, and of its lumps. */
const GRIME = 0x7d7440, MUD = 0x54431f;

/** The shapes, in white and greys: each instance gives the colour. Their foot at 0, forward along x. */
function shapes(): Record<Shape, Solid> {
  const s = (f: (b: Solid) => void) => { const b = new Solid(); f(b); return b; };
  return {
    crate: s((b) => {
      b.box(WHITE, -0.17, -0.17, 0, 0.17, 0.17, 0.3);
      for (const x of [-0.185, 0.135]) for (const y of [-0.185, 0.135]) b.box(DARK, x, y, 0, x + 0.05, y + 0.05, 0.315);
      b.box(DARK, -0.185, -0.185, 0.13, 0.185, 0.185, 0.17);
    }),
    barrel: s((b) => {
      b.round(WHITE, 0, 0, 0, 0.17, 0.14, 0.2, 10, false), b.round(WHITE, 0, 0, 0.17, 0.34, 0.2, 0.14, 10);
      for (const z of [0.07, 0.24]) b.round(DARK, 0, 0, z, z + 0.04, 0.188, 0.188, 10, false);
    }),
    sack: s((b) => {
      b.round(WHITE, 0, 0, 0, 0.18, 0.17, 0.2, 7, false), b.round(WHITE, 0, 0, 0.18, 0.29, 0.2, 0.07, 7);
      b.round(DARK, 0, 0, 0.28, 0.31, 0.08, 0.08, 7), b.round(WHITE, 0, 0, 0.31, 0.37, 0.05, 0.1, 7);
    }),
    // (a wagon: its floor, its front, four wheels on the rails)
    cart: s((b) => {
      b.box(WHITE, -0.25, -0.17, 0.05, 0.25, 0.17, 0.1), b.box(WHITE, 0.2, -0.17, 0.1, 0.25, 0.17, 0.2), b.box(DARK, 0.25, -0.05, 0.04, 0.31, 0.05, 0.1);
      for (const x of [-0.17, 0.17]) for (const y of [-0.18, 0.18]) b.box(DARK, x - 0.05, y - 0.02, 0, x + 0.05, y + 0.02, 0.09);
    }),
    // (the wagon of a monorail: it sits astride the beam)
    pod: s((b) => {
      b.box(WHITE, -0.25, -0.17, 0.05, 0.25, 0.17, 0.11), b.box(WHITE, 0.25, -0.12, 0, 0.32, 0.12, 0.1), b.box(DARK, 0.2, -0.17, 0.11, 0.25, 0.17, 0.2);
      for (const y of [-0.17, 0.12]) b.box(DARK, -0.23, y, -0.1, 0.23, y + 0.05, 0.05);
    }),
    tray: s((b) => { b.box(WHITE, -0.19, -0.19, 0, 0.19, 0.19, 0.05), b.box(DARK, -0.12, -0.12, 0.05, 0.12, 0.12, 0.07); }),
    open: s((b) => {
      b.box(DARK, -0.16, -0.16, 0, 0.16, 0.16, 0.04);
      for (const [x0, y0, x1, y1] of [[-0.16, -0.16, -0.12, 0.16], [0.12, -0.16, 0.16, 0.16], [-0.12, -0.16, 0.12, -0.12], [-0.12, 0.12, 0.12, 0.16]]) b.box(WHITE, x0, y0, 0.04, x1, y1, 0.2);
    }),
    pot: s((b) => { b.round(WHITE, 0, 0, 0, 0.22, 0.14), b.round(0xbbbbc4, 0, 0, 0.22, 0.26, 0.16), b.round(WHITE, 0, 0, 0.26, 0.27, 0.11); }),
    bottle: s((b) => { b.round(WHITE, 0, 0, 0, 0.18, 0.12), b.round(WHITE, 0, 0, 0.18, 0.24, 0.12, 0.05, 8, false), b.round(WHITE, 0, 0, 0.24, 0.31, 0.05), b.round(0xe0c080, 0, 0, 0.31, 0.36, 0.065); }),
    roll: s((b) => { b.round(DARK, 0, 0, 0, 0.03, 0.18, 0.18, 10), b.round(WHITE, 0, 0, 0.03, 0.17, 0.15, 0.15, 10), b.round(DARK, 0, 0, 0.17, 0.2, 0.18, 0.18, 10), b.round(0x332d3d, 0, 0, 0.2, 0.21, 0.06); }),
    star: s((b) => {
      const at = (i: number): [number, number, number] => { const r = i % 2 ? 0.055 : 0.13, a = i / 10 * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r, 0]; };
      for (let i = 0; i < 10; i++) b.quad(WHITE, [0, 0, 0.025], at(i), at(i + 1), [0, 0, 0.025]);
    }),
    cross: s((b) => {
      b.box(WHITE, -0.205, -0.035, -0.2, 0.205, 0.035, 0.015), b.box(WHITE, -0.035, -0.205, -0.2, 0.035, 0.205, 0.015);
      b.box(WHITE, -0.09, -0.03, 0.015, -0.01, 0.03, 0.08), b.box(WHITE, 0.01, -0.03, 0.015, 0.09, 0.03, 0.08);
    }),
    // (lumps of mud: round the foot, and on top)
    mud: s((b) => {
      for (const [x, y, z, r] of [[0.18, 0.06, 0.05, 0.05], [-0.07, 0.18, 0.09, 0.06], [-0.18, -0.08, 0.03, 0.055], [0.08, -0.18, 0.11, 0.045]]) b.box(WHITE, x - r, y - r, z - r, x + r, y + r, z + r * 0.7);
    }),
    splat: s((b) => { b.round(WHITE, -0.07, -0.05, -0.01, 0.045, 0.085, 0.05, 6), b.round(WHITE, 0.08, 0.07, -0.01, 0.03, 0.06, 0.03, 6), b.round(WHITE, 0.09, -0.1, -0.01, 0.02, 0.035, 0.02, 5); }),
    // (a strap over the parcel and the small box it holds)
    tie: s((b) => { b.box(DARK, -0.19, -0.04, -0.03, 0.19, 0.04, 0.02), b.box(WHITE, -0.09, -0.09, 0.02, 0.09, 0.09, 0.16), b.box(DARK, -0.095, -0.02, 0.02, 0.095, 0.02, 0.165); }),
  };
}
/** How much larger than drawn what rides is. */
const BIG = 1.45;
const TALL: Record<Shape, number> = { cart: 0.1, pod: 0.1, crate: 0.3, barrel: 0.34, sack: 0.33, tray: 0.07, open: 0.2, pot: 0.27, bottle: 0.36, roll: 0.21, star: 0, cross: 0, mud: 0, splat: 0, tie: 0 };

export class Parcels {
  readonly group = new THREE.Group();
  private material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  private meshes = new Map<Shape, THREE.InstancedMesh>();
  private icons = new Map<string, { points: THREE.Points; at: THREE.BufferAttribute; n: number }>();
  private m = new THREE.Matrix4();
  private tint = new THREE.Color();
  private x = new THREE.Vector3();
  private y = new THREE.Vector3();
  private z = new THREE.Vector3();

  constructor(private items: Items) {
    for (const [name, solid] of Object.entries(shapes()) as [Shape, Solid][]) {
      const mesh = new THREE.InstancedMesh(solid.geometry(), this.material, MOST);
      for (let i = 0; i < MOST; i++) mesh.setColorAt(i, this.tint);
      mesh.count = 0, mesh.frustumCulled = false;
      this.meshes.set(name, mesh), this.group.add(mesh);
    }
  }
  begin(): void {
    for (const m of this.meshes.values()) m.count = 0;
    for (const i of this.icons.values()) i.n = 0;
  }
  private put(shape: Shape, hex: number, x: number, y: number, z: number): void {
    const mesh = this.meshes.get(shape)!, i = mesh.count;
    if (i >= MOST) return;
    this.m.makeBasis(this.x, this.y, this.z).setPosition(x, y, z);
    mesh.setMatrixAt(i, this.m), mesh.setColorAt(i, this.tint.setHex(hex)), mesh.count++;
  }
  /** A supply standing still, small: in a station's store, on a kiosk. */
  supply(s: Supply, x: number, y: number, z: number, size = 1): void {
    const [shape, hex] = SUPPLY_LOOK[s];
    this.x.set(size, 0, 0), this.y.set(0, size, 0), this.z.set(0, 0, size);
    this.put(shape, hex, x, y, z);
  }
  /**
   * A parcel at (x, y, z), going along t with `s` to its left and `u` over it (unit vectors). It shakes and hops when its
   * pep is high.
   */
  ride(parcel: Parcel, x: number, y: number, z: number, t: THREE.Vector3, s: THREE.Vector3, u: THREE.Vector3, time: number, id: number, cart?: number, astride = false): void {
    const pep = parcel.pep / 100, roll = Math.sin(time * 9 + id * 2.3) * 0.22 * Math.max(0, pep - 0.2);
    const hop = pep > 0.4 ? Math.abs(Math.sin(time * 8 + id * 1.7)) * 0.12 * (pep - 0.4) : 0;
    const c = Math.cos(roll), d = Math.sin(roll);
    this.x.copy(t).multiplyScalar(BIG), this.y.copy(s).multiplyScalar(c * BIG).addScaledVector(u, d * BIG), this.z.copy(u).multiplyScalar(c * BIG).addScaledVector(s, -d * BIG);
    x += u.x * hop, y += u.y * hop, z += u.z * hop;
    this.put(astride ? "pod" : "cart", cart ?? (parcel.item[0] === "@" ? 0x5a8fc8 : 0xd8433a), x, y, z);
    x += this.z.x * 0.1, y += this.z.y * 0.1, z += this.z.z * 0.1;
    const supply = parcel.item[0] === "@" ? SUPPLY_LOOK[parcel.item.slice(1) as Supply] : undefined;
    const shape: Shape = supply ? supply[0] : parcel.wrap ?? "tray";
    const hex = supply ? supply[1] : parcel.dirty ? GRIME : !parcel.wrap ? 0xd9a441 : parcel.paint ? parseInt(PAINT_HEX[parcel.paint].slice(1), 16) : parcel.wrap === "crate" ? 0xc79a62 : parcel.wrap === "barrel" ? 0xb0703f : 0xd9c79a;
    this.put(shape, hex, x, y, z);
    const top = TALL[shape], on = (k: number) => [x + this.z.x * k, y + this.z.y * k, z + this.z.z * k] as const;
    if (parcel.dirty) this.put("mud", MUD, x, y, z), this.put("splat", MUD, ...on(top));
    if (parcel.with) this.put("tie", 0xe8a92c, ...on(top + (parcel.ribbon ? 0.09 : 0)));
    if (parcel.ribbon) this.put("cross", 0xff5fa2, ...on(top));
    if (parcel.stamp) this.put("star", 0xffe14a, ...on(top + (parcel.ribbon ? 0.1 : 0.015)));
    const up = z + (parcel.wrap ? 0.66 : 0.3);
    if (!supply) this.icon(parcel.item, x, y, up);
    if (parcel.with) this.icon(parcel.with, x, y, up + 0.42);
  }
  /** The icon of a thing, floating at a point. */
  icon(item: string, x: number, y: number, z: number): void {
    let had = this.icons.get(item);
    if (!had) {
      const g = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(new Float32Array(MOST * 3), 3);
      g.setAttribute("position", at);
      const material = new THREE.PointsMaterial({ size: 16, sizeAttenuation: false, transparent: true, alphaTest: 0.2, color: this.items[item]?.color ?? "#ffffff" });
      const url = this.items[item]?.icon;
      if (url) new THREE.TextureLoader().load(url, (t) => (material.map = t, material.color.set("#ffffff"), material.needsUpdate = true));
      had = { points: new THREE.Points(g, material), at, n: 0 };
      had.points.frustumCulled = false, had.points.renderOrder = 2;
      this.icons.set(item, had), this.group.add(had.points);
    }
    if (had.n < MOST) had.at.setXYZ(had.n++, x, y, z);
  }
  end(iconPx: number): void {
    for (const m of this.meshes.values()) m.instanceMatrix.needsUpdate = true, m.instanceColor!.needsUpdate = true;
    for (const i of this.icons.values()) {
      i.points.geometry.setDrawRange(0, i.n), i.at.needsUpdate = true;
      (i.points.material as THREE.PointsMaterial).size = iconPx;
    }
  }
  close(): void {
    for (const m of this.meshes.values()) m.geometry.dispose();
    for (const i of this.icons.values()) {
      const m = i.points.material as THREE.PointsMaterial;
      i.points.geometry.dispose(), m.map?.dispose(), m.dispose();
    }
    this.material.dispose();
  }
}
