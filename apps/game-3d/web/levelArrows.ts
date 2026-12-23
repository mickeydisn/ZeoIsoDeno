/** The small green arrow over each building that can rise now (switched off in the window of a building). */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { levelOffer } from "@iso-engine/game/upgrade.ts";
import { arrowsOn } from "../../../libs/web/gameUi/build/levelCard.ts";

let material: THREE.SpriteMaterial | undefined;

function arrow(): THREE.SpriteMaterial {
  if (material) return material;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#58c443", g.strokeStyle = "#143a0c", g.lineWidth = 6, g.lineJoin = "round";
  g.beginPath();
  for (const [x, y] of [[32, 5], [59, 34], [43, 34], [43, 58], [21, 58], [21, 34], [5, 34]]) g.lineTo(x, y);
  g.closePath(), g.stroke(), g.fill();
  return material = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true });
}

export class LevelArrows {
  private shown = new Map<number, THREE.Sprite>();
  private at = 0;

  constructor(private parent: THREE.Object3D) {}

  /** Looked at once a second: the materials change all the time. */
  sync(s: GameState, rules: Rules, height: (x: number, z: number) => number, now = performance.now()): void {
    if (now - this.at < 1000) return;
    this.at = now;
    // none over an open window
    const want = new Set<number>(), on = arrowsOn() && !document.querySelector(".jeu-bag:not([hidden])");
    for (const p of on ? s.placed : []) {
      const offer = levelOffer(s, rules, p);
      if (!offer || offer.why) continue;
      want.add(p.id);
      if (this.shown.has(p.id)) continue;
      const m = new THREE.Sprite(arrow());
      m.scale.setScalar(0.27);
      m.renderOrder = 17;
      const x = Math.min(...p.cells.map((c) => c.x)) + 0.15, z = Math.min(...p.cells.map((c) => c.y)) + 0.15;
      m.position.set(x, height(x, z) + 1.6, z);
      this.parent.add(m);
      m.updateMatrixWorld(true);
      this.shown.set(p.id, m);
    }
    for (const [id, m] of this.shown) if (!want.has(id)) this.parent.remove(m), this.shown.delete(id);
  }
}
