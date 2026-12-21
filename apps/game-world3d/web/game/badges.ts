/// <reference lib="dom" />
/**
 * On each building that makes or keeps something, the picture of that thing on a small dark plate,
 * so the camp reads at a glance from above: what a post gathers, what a workshop makes, what a
 * reserve holds most of. Always the same size on the ground, seen through what stands in front.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { majorityOf } from "@iso-engine/game/flows.ts";
import type { GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { iconUrl } from "./icons.ts";
import { PICTURES } from "./sprites.ts";

const PIXELS = 128;

const materials = new Map<string, THREE.SpriteMaterial>();
function plateOf(item: string): THREE.SpriteMaterial {
  const known = materials.get(item);
  if (known) return known;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = PIXELS;
  const c = canvas.getContext("2d")!, map = new THREE.CanvasTexture(canvas);
  c.fillStyle = "rgba(14, 13, 12, .74)";
  c.strokeStyle = "rgba(214, 178, 110, .85)";
  c.lineWidth = 5;
  c.beginPath();
  c.roundRect(8, 8, PIXELS - 16, PIXELS - 16, 12);
  c.fill();
  c.stroke();
  const img = new Image();
  img.onload = () => {
    c.drawImage(img, 16, 16, PIXELS - 32, PIXELS - 32);
    map.needsUpdate = true;
  };
  img.src = iconUrl(item);
  const mat = new THREE.SpriteMaterial({ map, depthTest: false, transparent: true, toneMapped: false });
  materials.set(item, mat);
  return mat;
}

/** What a building shows: what it makes, or what it holds most of; null: nothing. */
export function badgeOf(p: Placed, rules: Rules): string | null {
  const def = p.built ? rules.builds.find((b) => b.id === p.build) : undefined;
  if (PICTURES.has(p.build) && def?.role !== "depot") return null; // its picture says what it makes
  return def?.extractor?.item ?? def?.workshop?.out[0]?.id ?? (def?.role === "depot" ? majorityOf(p) : null);
}

export class Badges {
  readonly group = new THREE.Group();
  private shown = new Map<number, THREE.Sprite>();

  /** `at`: where a building is drawn (the middle of its first tile), null: not drawn yet. */
  sync(s: GameState, rules: Rules, at: (p: Placed) => THREE.Vector3 | null): void {
    const seen = new Set<number>();
    for (const p of s.placed) {
      const item = badgeOf(p, rules), pos = item && at(p);
      if (!item || !pos) continue;
      seen.add(p.id);
      let sprite = this.shown.get(p.id);
      if (!sprite) {
        this.shown.set(p.id, sprite = new THREE.Sprite(plateOf(item)));
        sprite.renderOrder = 17;
        this.group.add(sprite);
      }
      sprite.material = plateOf(item);
      const w = Math.max(...p.cells.map((c) => c.x)) - p.cells[0].x, h = Math.max(...p.cells.map((c) => c.y)) - p.cells[0].y;
      sprite.scale.setScalar(w ? 0.85 : 0.6);
      sprite.position.set(pos.x + w / 2, pos.y + 0.55, pos.z + h / 2 + 0.15);
    }
    for (const [id, sprite] of this.shown) {
      if (seen.has(id)) continue;
      this.group.remove(sprite);
      this.shown.delete(id);
    }
  }
}
