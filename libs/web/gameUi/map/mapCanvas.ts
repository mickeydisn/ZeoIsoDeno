/// <reference lib="dom" />
/** The map on a canvas: land, fog with a soft edge, camp, layer, icons; drag, wheel and click. */
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { landPicture } from "./land.ts";
import { type LayerId, layerSpots } from "./layers.ts";
import { MARK_NAME, MARK_SIGN, type MapData } from "./mapData.ts";

export interface Thing {
  id: string;
  name: string;
  what: string;
  x: number;
  y: number;
  sign: string;
  color: string;
}

export function thingsOf(d: MapData): Thing[] {
  return [
    ...d.trains.map((t) => ({ id: `train:${t.id}`, name: `Train ${t.id}`, what: t.waits ? "Voie occupée" : "Train", x: t.x, y: t.y, sign: t.waits ? "⚠" : "▬", color: t.waits ? "#ee5a4a" : "#e8dfc8" })),
    { id: "camp", name: "Le camp", what: "Ton village", x: d.home.x, y: d.home.y, sign: "★", color: "#ffd36b" },
    ...d.towns.map((t) => ({ id: `town:${t.id}`, name: t.name, what: `Ville de niveau ${t.level}`, x: t.x, y: t.y, sign: "⬟", color: "#f1efea" })),
    ...d.marks.map((m) => ({ id: m.id, name: m.name, what: `${MARK_NAME[m.kind]}${m.found ? " (trouvé)" : ""}`, x: m.x, y: m.y, sign: MARK_SIGN[m.kind], color: m.found ? "#bfe79a" : "#ffad94" })),
  ];
}

/** Where the view looks (tiles) and how many pixels a tile takes. */
export interface View {
  x: number;
  y: number;
  zoom: number;
}

function fogMask(d: MapData, size: number): HTMLCanvasElement {
  const holes = document.createElement("canvas");
  holes.width = holes.height = size;
  const g = holes.getContext("2d")!, k = size / (2 * d.half);
  g.fillStyle = "#14130f";
  g.fillRect(0, 0, size, size);
  g.globalCompositeOperation = "destination-out";
  g.filter = "blur(6px)";
  g.fillStyle = "#000";
  for (const a of d.seen) g.fillRect((a.x - d.home.x + d.half) * k - 1, (a.y - d.home.y + d.half) * k - 1, d.area * k + 2, d.area * k + 2);
  return holes;
}

/** The whole picture (land, paths, buildings, fog), in the square of the map. */
export function basePicture(d: MapData, s: GameState, size = 768): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d")!, k = size / (2 * d.half);
  const px = (x: number) => (x - d.home.x + d.half) * k, py = (y: number) => (y - d.home.y + d.half) * k;
  const land = landPicture(d.home, d.half);
  g.fillStyle = "#4c5a3a";
  g.fillRect(0, 0, size, size);
  g.imageSmoothingQuality = "high";
  if (land) g.drawImage(land, 0, 0, size, size);
  g.fillStyle = "#d9b77e";
  for (const key of Object.keys(s.paths)) {
    const [x, y] = key.split(",").map(Number);
    g.fillRect(px(x), py(y), Math.max(1, k), Math.max(1, k));
  }
  g.fillStyle = "#f6e3bd";
  for (const p of s.placed) for (const c of p.cells) g.fillRect(px(c.x), py(c.y), Math.max(2, k), Math.max(2, k));
  g.drawImage(fogMask(d, size), 0, 0);
  return canvas;
}

export class MapCanvas {
  /** The iso page: a square canvas, and the first view goes to what has been seen (no dark band round it). */
  static snug = false;
  readonly root = document.createElement("canvas");
  private tip = "";
  private view: View;
  private data!: MapData;
  private state!: GameState;
  private rules!: Rules;
  private base!: HTMLCanvasElement;
  private layer: LayerId = "none";
  private picked: { x: number; y: number } | null = null;

  /** `pick`: a click on the land (a thing near it, or null). */
  constructor(private pick: (thing: Thing | null, x: number, y: number) => void) {
    this.root.width = 640;
    this.root.height = MapCanvas.snug ? 640 : 560;
    this.root.className = "mp-canvas";
    this.view = { x: Number.NaN, y: 0, zoom: 1 };
    let drag: { x: number; y: number; moved: boolean } | null = null;
    this.root.addEventListener("pointerdown", (e) => {
      drag = { x: e.clientX, y: e.clientY, moved: false };
      this.root.setPointerCapture(e.pointerId);
    });
    this.root.addEventListener("pointermove", (e) => {
      const at = this.tileAt(e);
      if (drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 3) {
        const k = this.root.width / this.root.clientWidth / this.view.zoom;
        this.view.x -= (e.clientX - drag.x) * k;
        this.view.y -= (e.clientY - drag.y) * k;
        drag = { x: e.clientX, y: e.clientY, moved: true };
      }
      this.tip = this.near(at.x, at.y)?.id ?? "";
      this.draw();
    });
    this.root.addEventListener("pointerup", (e) => {
      if (drag && !drag.moved) {
        const at = this.tileAt(e);
        this.pick(this.near(at.x, at.y), Math.round(at.x), Math.round(at.y));
      }
      drag = null;
    });
    this.root.addEventListener("wheel", (e) => {
      e.preventDefault();
      const at = this.tileAt(e), fit = this.root.height / (2 * this.data.half);
      const zoom = Math.max(fit, Math.min(fit * 16, this.view.zoom * (e.deltaY < 0 ? 1.25 : 0.8)));
      // the tile under the mouse stays there
      this.view.x = at.x - (at.x - this.view.x) * this.view.zoom / zoom;
      this.view.y = at.y - (at.y - this.view.y) * this.view.zoom / zoom;
      this.view.zoom = zoom;
      this.draw();
    }, { passive: false });
  }

  show(d: MapData, s: GameState, rules: Rules, layer: LayerId, picked: { x: number; y: number } | null): void {
    this.data = d;
    this.state = s;
    this.rules = rules;
    this.layer = layer;
    this.picked = picked;
    const first = Number.isNaN(this.view.x);
    if (first) this.view = { x: d.home.x, y: d.home.y, zoom: this.root.height / (2 * d.half) };
    if (first && MapCanvas.snug && d.seen.length) {
      const xs = d.seen.map((a) => a.x), ys = d.seen.map((a) => a.y), x0 = Math.max(Math.min(...xs), d.home.x - d.half), y0 = Math.max(Math.min(...ys), d.home.y - d.half), x1 = Math.min(Math.max(...xs) + d.area, d.home.x + d.half), y1 = Math.min(Math.max(...ys) + d.area, d.home.y + d.half);
      this.view = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, zoom: Math.max(this.view.zoom, this.root.height / Math.max(x1 - x0, y1 - y0)) };
    }
    this.base = basePicture(d, s);
    this.draw();
  }

  /** Looks at a tile, close up for the layers of the camp. */
  focus(x: number, y: number, zoom?: number): void {
    this.view = { x, y, zoom: zoom ?? this.view.zoom };
    this.draw();
  }

  private screen(x: number, y: number): [number, number] {
    return [(x - this.view.x) * this.view.zoom + this.root.width / 2, (y - this.view.y) * this.view.zoom + this.root.height / 2];
  }

  private tileAt(e: MouseEvent): { x: number; y: number } {
    const box = this.root.getBoundingClientRect(), k = this.root.width / box.width;
    return { x: this.view.x + ((e.clientX - box.left) * k - this.root.width / 2) / this.view.zoom, y: this.view.y + ((e.clientY - box.top) * k - this.root.height / 2) / this.view.zoom };
  }

  private near(x: number, y: number): Thing | null {
    const reach = 14 / this.view.zoom;
    return thingsOf(this.data).find((t) => Math.hypot(t.x - x, t.y - y) <= reach) ?? null;
  }

  private draw(): void {
    const g = this.root.getContext("2d")!, d = this.data, z = this.view.zoom;
    const { width, height } = this.root;
    g.fillStyle = "#14130f";
    g.fillRect(0, 0, width, height);
    const [x0, y0] = this.screen(d.home.x - d.half, d.home.y - d.half);
    g.drawImage(this.base, x0, y0, 2 * d.half * z, 2 * d.half * z);
    for (const spot of layerSpots(this.layer, this.state, this.rules)) {
      const [x, y] = this.screen(spot.x, spot.y), r = Math.max(3, spot.r * z);
      g.fillStyle = spot.color;
      g.beginPath();
      if (spot.square) g.rect(x - r / 2, y - r / 2, r, r);
      else g.arc(x, y, r, 0, 2 * Math.PI);
      g.fill();
      // a shape says it too: stopped, slowed, fine
      if (spot.square && r >= 12 && document.documentElement.classList.contains("shapes")) {
        g.fillStyle = "#000";
        g.font = `${Math.min(20, r)}px sans-serif`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(spot.color.startsWith("rgba(240, 90") ? "■" : spot.color.startsWith("rgba(240, 200") ? "▲" : "●", x, y);
      }
    }
    g.strokeStyle = "#e09a35";
    g.lineWidth = 3;
    for (const l of d.links) {
      // a link that carries nothing is red and dashed
      g.strokeStyle = l.blocked ? "#ee5a4a" : "#e09a35";
      g.setLineDash(l.blocked ? [10, 7] : []);
      g.beginPath();
      g.moveTo(...this.screen(l.from.x, l.from.y));
      g.lineTo(...this.screen(l.to.x, l.to.y));
      g.stroke();
    }
    g.setLineDash([]);
    g.textAlign = "center";
    g.textBaseline = "middle";
    const text = (t: string, x: number, y: number, color: string, font: string) => {
      g.font = font;
      g.lineWidth = 4;
      g.strokeStyle = "rgba(0,0,0,.8)";
      g.strokeText(t, x, y);
      g.fillStyle = color;
      g.fillText(t, x, y);
    };
    const boxes: [number, number, number][] = [];
    const things = thingsOf(d);
    for (const t of things) {
      const [x, y] = this.screen(t.x, t.y);
      text(t.sign, x, y, t.color, "22px sans-serif");
    }
    // the names: the one under the mouse, then those that have room
    for (const t of [...things].sort((a) => (a.id === this.tip ? -1 : 0))) {
      const [x, y] = this.screen(t.x, t.y), ly = y + 22;
      g.font = "18px 'Segoe UI', sans-serif";
      const half = g.measureText(t.name).width / 2;
      const free = !boxes.some(([bx, by, bh]) => Math.abs(bx - x) < bh + half && Math.abs(by - ly) < 20);
      if (t.id !== this.tip && (!free || t.id !== "camp" && z * d.half < height)) continue;
      boxes.push([x, ly, half]);
      text(t.name, x, ly, "#fff", "18px 'Segoe UI', sans-serif");
    }
    if (d.hint) {
      const a = (d.hint.angle * Math.PI) / 180;
      text("?", width / 2 + Math.cos(a) * (width / 2 - 24), height / 2 + Math.sin(a) * (height / 2 - 24), "#ffd36b", "bold 30px sans-serif");
    }
    if (this.picked) text("✚", ...this.screen(this.picked.x, this.picked.y), "#fff", "26px sans-serif");
  }
}
