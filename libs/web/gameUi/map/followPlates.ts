/// <reference lib="dom" />
/**
 * The land of the map that follows the player, drawn ahead in plates of 32 x 32 tiles: ground, relief, plants, paths,
 * buildings. A plate is drawn again only when something on it changed, and at most one for each picture.
 */
import type { GameState, Point, Rules } from "@iso-engine/game/types.ts";
import { categoryOf } from "../build/category.ts";
import { isShaped, lighter, openTiles, outlineOf, shapeVersion } from "./growShape.ts";
import { mapTowns, type MapTown, townSizeKey } from "./followTowns.ts";
import type { PlantSeen, SceneLand } from "../play/world/scene.ts";
import { growStamp } from "@iso-engine/game/growing/growing.ts";
import { FAMILY, footprint, groundColor, landOf, marksOf, oreColor, PLATE, plateKey } from "./followMath.ts";

/** Plates kept at most: more than the middle zoom shows. */
const KEPT = 260;
/** Px of a tile: sharp on a close map of a screen with 2 px for one. */
const SCALE = 8;
export const PATH: Record<string, string> = { gravel: "#cfc4ae", stone: "#c9ced6", flagstone: "#d8dbe0", asphalt: "#5b5e66", rail: "#3a2f2a", strap: "#7c5a36", belt: "#4a4d57" };
const EARTH = "#f0d7a0", PLANKS = "#a8713d", EDGE = "#2b2622";

type Ctx = CanvasRenderingContext2D;
const dot = (g: Ctx, x: number, y: number, r: number, color: string): void => {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, 2 * Math.PI);
  g.fill();
};

/** Paths, rails and buildings; the plane of `g` is in tiles, from (x0, y0). `inside`: only what touches it is drawn. */
export function drawBuilt(g: Ctx, s: GameState, rules: Rules, x0: number, y0: number, side: number): void {
  const inside = (x: number, y: number) => x >= x0 - 1 && y >= y0 - 1 && x <= x0 + side && y <= y0 + side;
  const groups = new Map<string, Point[]>();
  for (const tile in s.paths) {
    const comma = tile.indexOf(","), x = +tile.slice(0, comma), y = +tile.slice(comma + 1);
    if (!inside(x, y)) continue;
    const kind = s.paths[tile], color = s.bridges?.[tile] && kind === true ? PLANKS : PATH[String(kind)] ?? EARTH;
    groups.get(color)?.push({ x, y }) ?? groups.set(color, [{ x, y }]);
  }
  g.lineCap = "round";
  for (const [color, tiles] of groups) {
    const line = () => {
      g.beginPath();
      for (const { x, y } of tiles) {
        const cx = x - x0 + 0.5, cy = y - y0 + 0.5;
        g.moveTo(cx, cy);
        g.lineTo(cx, cy);
        // half way to each neighbour, so that two plates meet
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (`${x + dx},${y + dy}` in s.paths) g.moveTo(cx, cy), g.lineTo(cx + dx / 2, cy + dy / 2);
      }
      g.stroke();
    };
    const rail = color === PATH.rail;
    g.strokeStyle = rail ? "#efe9dc" : "rgba(43, 38, 34, .55)";
    g.lineWidth = 0.95;
    line();
    g.strokeStyle = color;
    g.lineWidth = rail ? 0.45 : 0.68;
    line();
  }
  const families = new Map(rules.builds.map((b) => [b.id, FAMILY[categoryOf(b)]]));
  for (const p of s.placed) {
    if (!p.cells.length) continue;
    if (isShaped(p)) {
      drawShape(g, s, rules, p, families.get(p.build) ?? FAMILY.camp, x0, y0, inside);
      continue;
    }
    const { x, y, w, h } = footprint(p);
    if (!inside(x, y) && !inside(x + w - 1, y + h - 1)) continue;
    g.globalAlpha = p.built ? 1 : 0.55;
    g.fillStyle = EDGE;
    g.fillRect(x - x0, y - y0, w, h);
    g.fillStyle = families.get(p.build) ?? FAMILY.camp;
    g.fillRect(x - x0 + 0.22, y - y0 + 0.22, w - 0.44, h - 0.44);
  }
  g.globalAlpha = 1;
}

/** A growing building, tile by tile: court and paths lighter, its parts in their family's colour, one outline. */
function drawShape(g: Ctx, s: GameState, rules: Rules, p: GameState["placed"][number], color: string, x0: number, y0: number, inside: (x: number, y: number) => boolean): void {
  // most buildings stand on other plates: their outline is not worked out for nothing
  if (!p.cells.some((c) => inside(c.x, c.y))) return;
  const owner = p.part ? s.placed.find((q) => q.id === p.part!.of) : p, open = owner && openTiles(owner, rules), light = lighter(color);
  g.globalAlpha = p.built ? 1 : 0.55;
  for (const c of p.cells) {
    if (!inside(c.x, c.y)) continue;
    g.fillStyle = open?.has(`${c.x},${c.y}`) ? light : color;
    g.fillRect(c.x - x0, c.y - y0, 1, 1);
  }
  if (p.part) return;
  g.strokeStyle = EDGE;
  g.lineWidth = 0.22;
  g.beginPath();
  for (const [ax, ay, bx, by] of outlineOf(p.cells)) g.moveTo(ax - x0, ay - y0), g.lineTo(bx - x0, by - y0);
  g.stroke();
}

export function drawPlant(g: Ctx, p: Pick<PlantSeen, "sheet" | "label">, x: number, y: number, snow: boolean): void {
  if (p.label.startsWith("vox_ore_")) {
    g.fillStyle = "rgba(43, 38, 34, .5)";
    g.fillRect(x - 0.5, y - 0.5, 1, 1);
    g.fillStyle = oreColor(p.label);
    return g.fillRect(x - 0.36, y - 0.36, 0.72, 0.72);
  }
  if (p.sheet === "VoxRock") return dot(g, x, y, 0.36, "#5d626b"), dot(g, x - 0.06, y + 0.06, 0.24, "#b9bec6");
  if (p.sheet !== "VoxTree") return dot(g, x, y, 0.15, "#bcd27a");
  if (/bush|fern|reed|cactus/.test(p.label)) return dot(g, x, y, 0.28, "#4c7d2f");
  dot(g, x, y, 0.52, "#2c4a25");
  dot(g, x - 0.05, y + 0.1, 0.36, snow ? "#cfe0dd" : /pine|spruce|fir/.test(p.label) ? "#3f7a45" : "#4f8a34");
}

interface Plate {
  canvas: HTMLCanvasElement;
  mark: number;
}

export class Plates {
  private kept = new Map<string, Plate>();
  /** The plates whose land was asked for. */
  private made = new Set<string>();
  private marks = new Map<string, number>();
  private from: { harvested?: unknown; paths?: unknown; placed: string } = { placed: "" };

  private towns: MapTown = { paths: {}, placed: [], cover: new Set() };
  private townsKey = "";
  private shapes = shapeVersion;
  /** Moves when the player changed something. */
  version = 0;

  constructor(private land: SceneLand) {}

  /** The state with the streets and the buildings of the second towns, for `drawBuilt`. */
  withTowns(s: GameState): GameState {
    return this.towns.placed.length ? { ...s, paths: { ...this.towns.paths, ...s.paths }, placed: [...this.towns.placed, ...s.placed] } : s;
  }

  /** Reads what the player changed. */
  look(s: GameState, rules: Rules): void {
    const towns = townSizeKey(s);
    if (towns !== this.townsKey) {
      // a town grew: every plate is drawn again
      this.townsKey = towns;
      this.towns = mapTowns(s, rules, (x, y) => this.land.wetTile(x, y));
      this.kept.clear();
      this.from = { placed: "" };
      this.version++;
    }
    if (this.shapes !== shapeVersion) {
      // the shapes of the growing buildings have been read: every plate is drawn again
      this.shapes = shapeVersion;
      this.kept.clear();
      this.version++;
    }
    const placed = `${s.placed.map((p) => p.built ? p.id : -p.id).join()}|${growStamp(s.placed)}`;
    if (this.from.harvested === s.harvested && this.from.paths === s.paths && this.from.placed === placed) return;
    this.from = { harvested: s.harvested, paths: s.paths, placed };
    // a tick may copy these lists without changing them
    const before = this.marks, marks = this.marks = marksOf(s);
    if (marks.size !== before.size || [...marks].some(([key, n]) => before.get(key) !== n)) this.version++;
  }

  /** The plate as it was last drawn, or null; `fresh`: nothing changed on it since. */
  get(px: number, py: number): { canvas: HTMLCanvasElement; fresh: boolean } | null {
    const key = `${px},${py}`, plate = this.kept.get(key);
    return plate ? { canvas: plate.canvas, fresh: plate.mark === (this.marks.get(key) ?? 0) } : null;
  }

  /** Draws a plate; the first call for a land never read only makes that land (two pictures share the work). False: not drawn yet. */
  draw(px: number, py: number, s: GameState, rules: Rules): boolean {
    const first = `${px},${py}`;
    if (!this.kept.has(first) && !this.made.has(first)) {
      this.made.add(first);
      this.land.colorAt(px * PLATE, py * PLATE);
      return false;
    }
    const { land } = this, x0 = px * PLATE, y0 = py * PLATE, key = plateKey(x0, y0);
    const canvas = this.kept.get(key)?.canvas ?? document.createElement("canvas");
    canvas.width = canvas.height = PLATE * SCALE;
    const g = canvas.getContext("2d")!, ground = document.createElement("canvas"), level = (x: number, y: number) => land.levelAt?.(x, y) ?? 0;
    ground.width = ground.height = PLATE;
    const paint = ground.getContext("2d")!, img = paint.createImageData(PLATE, PLATE), snow = new Set<number>();
    for (let y = 0; y < PLATE; y++) {
      for (let x = 0; x < PLATE; x++) {
        const tx = x0 + x, ty = y0 + y, i = y * PLATE + x, wet = land.wetTile(tx, ty), map = land.colorAt(tx, ty) ?? [110, 130, 70];
        if (landOf(map, wet) === "snow") snow.add(i);
        // the last row has no neighbour in this plate: no other chunk is made for a shade
        img.data.set([...groundColor(map, wet, y < PLATE - 1 ? level(tx, ty) - level(tx, ty + 1) : 0), 255], 4 * i);
      }
    }
    paint.putImageData(img, 0, 0);
    g.scale(SCALE, SCALE);
    g.imageSmoothingEnabled = false;
    g.drawImage(ground, 0, 0);
    this.drawSteps(g, x0, y0, level);
    for (let y = 0; y < PLATE; y++) {
      for (let x = 0; x < PLATE; x++) {
        const p = land.plantAt(x0 + x, y0 + y);
        if (p && !this.towns.cover.has(`${x0 + x},${y0 + y}`)) drawPlant(g, p, x + 0.5, y + 0.5, snow.has(y * PLATE + x));
      }
    }
    drawBuilt(g, this.withTowns(s), rules, x0, y0, PLATE);
    this.kept.delete(key);
    this.kept.set(key, { canvas, mark: this.marks.get(key) ?? 0 });
    if (this.kept.size > KEPT) this.kept.delete(this.kept.keys().next().value!);
    return true;
  }

  /** The two sides one sees of a terrace: a line where the ground falls towards the bottom of the screen, the cliffs darker. */
  private drawSteps(g: Ctx, x0: number, y0: number, level: (x: number, y: number) => number): void {
    for (const cliff of [false, true]) {
      g.fillStyle = cliff ? "rgba(52, 44, 40, .62)" : "rgba(40, 52, 30, .24)";
      for (let y = 0; y < PLATE; y++) {
        for (let x = 0; x < PLATE; x++) {
          const here = level(x0 + x, y0 + y), left = x ? here - level(x0 + x - 1, y0 + y) : 0, right = y ? here - level(x0 + x, y0 + y - 1) : 0, wide = cliff ? 0.42 : 0.24;
          if (left > 0 && left > 2.8 === cliff) g.fillRect(x, y, wide, 1);
          if (right > 0 && right > 2.8 === cliff) g.fillRect(x, y, 1, wide);
        }
      }
    }
  }
}
