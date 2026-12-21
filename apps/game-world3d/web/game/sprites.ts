/// <reference lib="dom" />
/**
 * From above, a building is a painted picture standing on the map (game/images/<id>.webp), with its shadow lying on
 * the ground. On foot its 3D model takes over (works.ts). A building without a picture keeps its model in both views.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { Point } from "@iso-engine/game/types.ts";

/** The builds that have a picture. */
export const PICTURES = new Set([
  "slab", "campfire", "hut", "woodpile", "gatherer", "stonepicker", "fibrepicker", "totem", "cabane_a", "cabane_b", "ropewalk", "carpenter",
  "stonecutter", "engraver", "relay", "granary", "ironmine", "coppermine", "coalmine", "claypit", "kiln", "flaxpicker", "loom", "resintap",
  "tarpit", "smelter_iron", "smelter_copper",
]);

/** The light of the world on the pictures (they are painted in full light). */
const LIGHT = 0xd6ccbd;
const SITE = 0x8fc4ff;
/** Where the shadow of a point 1 tile high falls: to the right and away, as the sun of the world. */
const SHADE = { x: 0.62, z: -0.55 };

interface Picture {
  map: THREE.Texture;
  shade: THREE.Texture;
  /** Width over height. */
  ratio: number;
}

const cache = new Map<string, Promise<Picture>>();

/** The picture and its shadow (the same shape, black and soft). */
function load(id: string): Promise<Picture> {
  let p = cache.get(id);
  if (!p) {
    cache.set(id, p = (async () => {
      const img = new Image();
      img.src = new URL(`./game/images/${id}.webp`, document.baseURI).href;
      await img.decode();
      const canvas = document.createElement("canvas"), c = canvas.getContext("2d")!;
      canvas.width = img.width / 2;
      canvas.height = img.height / 2;
      c.filter = "blur(4px)";
      c.drawImage(img, 0, 0, canvas.width, canvas.height);
      c.filter = "none";
      c.globalCompositeOperation = "source-in";
      c.fillStyle = "#0a0704";
      c.fillRect(0, 0, canvas.width, canvas.height);
      const map = new THREE.Texture(img), shade = new THREE.CanvasTexture(canvas);
      map.anisotropy = 8;
      map.needsUpdate = true;
      return { map, shade, ratio: img.width / img.height };
    })());
  }
  return p;
}

const plane = (corners: number[], uv: number[]) => {
  const g = new THREE.BufferGeometry();
  const pick = (a: number[], n: number) => [0, 1, 2, 0, 2, 3].flatMap((i) => a.slice(i * n, i * n + n));
  g.setAttribute("position", new THREE.Float32BufferAttribute(pick(corners, 3), 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(pick(uv, 2), 2));
  return g;
};

/** The size of a picture on the map: a little more than the tiles of its building. */
export function pictureSize(w: number, h: number): number {
  return w * h === 1 ? 1.6 : ((w + h) / 2) * 1.2;
}

export class Sprite {
  readonly root = new THREE.Group();
  private face = new THREE.Group();
  private gone = false;

  /** `done`: how much of it is built (1: all). `tint`: a ghost of that colour. */
  constructor(readonly id: string, readonly done = 1, private tint?: number) {
    this.root.add(this.face);
    load(id).then((p) => !this.gone && this.build(p), () => {});
  }

  /** Puts it on the tiles `cells`: its foot at their near edge, in the middle. */
  place(cells: Point[], y: number): void {
    const xs = cells.map((c) => c.x), ys = cells.map((c) => c.y), x0 = Math.min(...xs), x1 = Math.max(...xs) + 1, y0 = Math.min(...ys), y1 = Math.max(...ys) + 1;
    this.size = pictureSize(x1 - x0, y1 - y0);
    this.root.position.set((x0 + x1) / 2, y + 0.03, y1 - 0.02);
    this.root.scale.setScalar(this.size);
  }
  private size = 1;

  private build(p: Picture): void {
    const w = Math.min(1, p.ratio), h = Math.min(1, 1 / p.ratio), l = -w / 2, r = w / 2;
    const add = (top: number, opacity: number, color: number) => {
      const m = new THREE.Mesh(plane([l, 0, 0, r, 0, 0, r, h * top, 0, l, h * top, 0], [0, 0, 1, 0, 1, top, 0, top]),
        new THREE.MeshBasicMaterial({ map: p.map, color, transparent: true, opacity, alphaTest: 0.06, side: THREE.DoubleSide, depthWrite: opacity === 1 }));
      m.renderOrder = opacity === 1 ? 5 : 6;
      this.face.add(m);
    };
    if (this.tint !== undefined) return add(1, 0.8, this.tint);
    if (this.done < 1) add(1, 0.38, SITE);
    if (this.done > 0) add(Math.max(0.04, this.done), 1, LIGHT);
    const lie = h * 0.8, dx = SHADE.x * lie, dz = SHADE.z * lie;
    const shade = new THREE.Mesh(plane([l, 0, 0, r, 0, 0, r + dx, 0, dz, l + dx, 0, dz], [0, 0, 1, 0, 1, 1, 0, 1]),
      new THREE.MeshBasicMaterial({ map: p.shade, transparent: true, opacity: 0.55 * this.done, depthWrite: false, side: THREE.DoubleSide }));
    shade.position.set(0, 0.004, -0.05);
    shade.renderOrder = 4;
    this.root.add(shade);
  }

  /** Each frame, from above: it faces the camera. */
  turn(camera: THREE.Camera): void {
    this.face.quaternion.copy(camera.quaternion);
  }

  dispose(): void {
    this.gone = true;
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    });
  }
}
