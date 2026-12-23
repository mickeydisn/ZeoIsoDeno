/**
 * While a home is placed: the quarter it would be in, as a coloured outline on the ground and its name on the
 * far side of it (what it does is said once, in the bubble of the mouse).
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { QUARTER_RADIUS, QUARTERS, type QuarterId } from "@iso-engine/game/quarters.ts";

export class QuarterSign {
  readonly group = new THREE.Group();
  private shown = "";
  private edge = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false });
  private fill = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.16, depthWrite: false });
  private word = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true }));
  private tiles: THREE.Mesh[] = [];

  constructor(private height: (x: number, z: number) => number) {
    this.word.scale.set(5, 0.9, 1);
    this.group.add(this.word);
    // one flat square a tile, so that it follows the ground
    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), strip = new THREE.PlaneGeometry(1, 0.2).rotateX(-Math.PI / 2);
    for (let dy = -QUARTER_RADIUS; dy <= QUARTER_RADIUS; dy++) {
      for (let dx = -QUARTER_RADIUS; dx <= QUARTER_RADIUS; dx++) {
        const add = (mesh: THREE.Mesh, ox: number, oz: number) => {
          mesh.userData = { dx: dx + ox, dy: dy + oz };
          mesh.frustumCulled = false;
          this.tiles.push(mesh);
          this.group.add(mesh);
        };
        add(new THREE.Mesh(flat, this.fill), 0, 0);
        if (Math.abs(dy) === QUARTER_RADIUS) add(new THREE.Mesh(strip, this.edge), 0, Math.sign(dy) * 0.4);
        if (Math.abs(dx) === QUARTER_RADIUS) {
          const side = new THREE.Mesh(strip, this.edge);
          side.rotation.y = Math.PI / 2;
          add(side, Math.sign(dx) * 0.4, 0);
        }
      }
    }
    this.group.visible = false;
  }

  /** `at`: the first cell of the home in hand. */
  show(q: QuarterId | null, at?: { x: number; y: number }): void {
    this.group.visible = !!q && !!at;
    if (!q || !at) return;
    const key = `${q} ${at.x} ${at.y}`;
    if (key === this.shown) return;
    this.shown = key;
    const { color, name } = QUARTERS[q];
    this.edge.color.set(color);
    this.fill.color.set(color);
    for (const t of this.tiles) {
      const x = at.x + 0.5 + t.userData.dx, z = at.y + 0.5 + t.userData.dy;
      t.position.set(x, this.height(x, z) + 0.09, z);
    }
    const far = at.y + 0.5 - QUARTER_RADIUS;
    this.word.position.set(at.x + 0.5, this.height(at.x + 0.5, far) + 1.5, far);
    this.label(name, color);
  }

  private label(text: string, color: string): void {
    const canvas = document.createElement("canvas");
    canvas.width = 500, canvas.height = 90;
    const c = canvas.getContext("2d")!;
    c.fillStyle = "rgba(28,24,20,.88)";
    c.fillRect(0, 0, 500, 90);
    c.strokeStyle = color;
    c.lineWidth = 10;
    c.strokeRect(5, 5, 490, 80);
    c.fillStyle = "#fff";
    c.font = "bold 44px sans-serif";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(text, 250, 47, 460);
    const material = this.word.material;
    material.map?.dispose();
    material.map = new THREE.CanvasTexture(canvas);
    material.needsUpdate = true;
  }
}
