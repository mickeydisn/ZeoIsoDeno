/** The ways and the things of a world over the land, with more detail the nearer the view is. */
import { iconUrl } from "../../../../libs/web/itemIcons.ts";
import { drawName, drawPlayer, drawSign, type SignKind } from "../../../../libs/web/gameUi/map/followMarks.ts";
import { middleTile, outlineOf } from "../../../../libs/web/gameUi/map/growShape.ts";
import { type Entity, LAYERS, type World } from "../world/model.ts";
import { markRadius } from "../world/query.ts";
import { type Camera, type Size, toScreen, toWorld } from "./camera.ts";

export interface Look {
  hidden: Set<string>;
  /** "layer/type" lit on the map, or "". */
  highlight: string;
  selected: Entity | null;
}

type Ctx = CanvasRenderingContext2D;
const SIGNS: Record<string, SignKind> = { camp: "camp", town: "town", village: "village", ruin: "ruin", cave: "cave", part: "part", station: "target", "Text box": "cross" };
const images = new Map<string, HTMLImageElement>();

let loaded = () => {};
/** Called when a picture has arrived. */
export const onPicture = (run: () => void): void => void (loaded = run);

/** The picture of an address, once it has loaded. */
function image(url: string): HTMLImageElement | null {
  let img = images.get(url);
  if (!img) {
    images.set(url, img = new Image());
    img.onload = () => loaded();
    img.src = url;
  }
  return img.complete && img.naturalWidth ? img : null;
}

export function drawWays(g: Ctx, world: World, camera: Camera, size: Size, look: Look): void {
  if (look.hidden.has("ways")) return;
  const k = camera.ppt, width = Math.max(1, k * 0.62), groups = new Map<string, { color: string; tiles: [number, number][]; lit: boolean }>();
  const a = toWorld(camera, size, 0, 0), b = toWorld(camera, size, size.w, size.h);
  for (const [key, way] of world.ways) {
    const comma = key.indexOf(","), x = +key.slice(0, comma), y = +key.slice(comma + 1);
    if (x < a.x - 2 || y < a.y - 2 || x > b.x + 1 || y > b.y + 1 || look.hidden.has(`ways/${way.type}`)) continue;
    const id = `${way.type}|${way.color}`;
    let group = groups.get(id);
    if (!group) groups.set(id, group = { color: way.color, tiles: [], lit: look.highlight === `ways/${way.type}` });
    group.tiles.push([x, y]);
  }
  g.lineCap = "round";
  for (const { color, tiles, lit } of groups.values()) {
    g.strokeStyle = g.fillStyle = lit ? "#ff3df0" : color;
    if (k < 4) {
      for (const [x, y] of tiles) {
        const p = toScreen(camera, size, x, y);
        g.fillRect(p.x, p.y, Math.max(lit ? 3 : 1, k), Math.max(lit ? 3 : 1, k));
      }
      continue;
    }
    g.lineWidth = width;
    g.beginPath();
    for (const [x, y] of tiles) {
      const c = toScreen(camera, size, x + 0.5, y + 0.5);
      g.moveTo(c.x, c.y);
      g.lineTo(c.x, c.y);
      // half way to each neighbour of the same ways
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (world.ways.has(`${x + dx},${y + dy}`)) g.moveTo(c.x, c.y), g.lineTo(c.x + dx * k / 2, c.y + dy * k / 2);
      }
    }
    g.stroke();
  }
}

function rect(camera: Camera, size: Size, e: Entity) {
  const p = toScreen(camera, size, e.x, e.y);
  return { x: p.x, y: p.y, w: e.w * camera.ppt, h: e.h * camera.ppt };
}

function block(g: Ctx, camera: Camera, size: Size, e: Entity): void {
  const r = rect(camera, size, e), k = camera.ppt;
  g.globalAlpha = e.ghost ? 0.5 : 1;
  const covered = e.cells && e.cells.length < e.w * e.h;
  if (covered || e.paint) {
    g.fillStyle = e.color;
    for (const [i, c] of e.cells!.entries()) {
      if (e.paint) g.fillStyle = e.paint[i];
      const p = toScreen(camera, size, c.x, c.y);
      g.fillRect(p.x, p.y, Math.max(1.5, k + 0.5), Math.max(1.5, k + 0.5));
    }
  } else {
    const edge = Math.min(2, k / 4), w = Math.max(3, r.w), h = Math.max(3, r.h);
    g.fillStyle = "#2b2622";
    g.fillRect(r.x, r.y, w, h);
    g.fillStyle = e.color;
    g.fillRect(r.x + edge, r.y + edge, w - 2 * edge, h - 2 * edge);
  }
  g.globalAlpha = 1;
  // on a shape the picture stays small, on a tile of it
  const side = Math.min(r.w, r.h, e.paint ? 3 * k : Infinity);
  if (!e.icon || side < 16) return;
  const img = image(e.icon());
  if (!img) return;
  // a light plate under the picture, its family colour stays round it
  const at = e.paint && middleTile(e.cells!), mid = at && toScreen(camera, size, at.x + 0.5, at.y + 0.5);
  const inner = side * 0.86, cx = mid ? mid.x : r.x + r.w / 2, cy = mid ? mid.y : r.y + r.h / 2;
  g.fillStyle = "rgba(250, 246, 234, .82)";
  g.beginPath();
  g.roundRect(cx - inner / 2, cy - inner / 2, inner, inner, inner / 6);
  g.fill();
  const scale = inner * 0.94 / Math.max(img.naturalWidth, img.naturalHeight);
  g.imageSmoothingEnabled = true;
  g.drawImage(img, cx - img.naturalWidth * scale / 2, cy - img.naturalHeight * scale / 2, img.naturalWidth * scale, img.naturalHeight * scale);
}

/** Side in px under which a building is too small on the screen for the pictures of its resources. */
const GOODS_FROM = 14;

/** The resources of a building, in the middle of the tiles it covers. */
function goods(g: Ctx, camera: Camera, size: Size, e: Entity): void {
  const r = rect(camera, size, e), room = Math.min(r.w, r.h);
  if (!e.goods?.length || room < GOODS_FROM) return;
  const mid = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length + 0.5;
  const at = e.paint && middleTile(e.cells!);
  const c = at ? toScreen(camera, size, at.x + 0.5, at.y + 0.5) : e.cells?.length ? toScreen(camera, size, mid(e.cells.map((q) => q.x)), mid(e.cells.map((q) => q.y))) : { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  const side = Math.min(30, Math.max(12, room * (e.goods.length > 1 ? 0.45 : 0.6)));
  g.imageSmoothingEnabled = true;
  e.goods.forEach((item, i) => {
    const x = c.x + (i - (e.goods!.length - 1) / 2) * side - side / 2, y = c.y - side / 2;
    g.fillStyle = "rgba(20, 20, 20, .75)";
    g.beginPath();
    g.roundRect(x, y, side, side, side / 6);
    g.fill();
    const img = image(iconUrl(item));
    if (img) g.drawImage(img, x + 1, y + 1, side - 2, side - 2);
  });
}

function mark(g: Ctx, camera: Camera, size: Size, e: Entity): void {
  const c = toScreen(camera, size, e.x + e.w / 2, e.y + e.h / 2), k = camera.ppt;
  if (e.layer === "player") {
    g.save();
    g.translate(c.x, c.y);
    g.scale(1.2, 1.2);
    drawPlayer(g, { x: 0, y: 0 }, -Math.PI / 2);
    g.restore();
    return;
  }
  if (e.layer === "places" || e.layer === "notes") return drawSign(g, SIGNS[e.type] ?? "cross", c, e.color, Math.max(0.8, Math.min(1.8, k / 10)));
  if (e.layer === "vehicles") return drawSign(g, "train", c, e.color, Math.max(0.7, Math.min(3, k / 10)));
  const r = markRadius(e.layer, k);
  g.beginPath();
  g.arc(c.x, c.y, r, 0, 2 * Math.PI);
  g.fillStyle = e.color;
  g.strokeStyle = "#26262b";
  g.lineWidth = Math.min(2, r / 2);
  g.stroke();
  g.fill();
}

/** Names, the biggest things first; a name never covers another. */
function names(g: Ctx, camera: Camera, size: Size, shown: Entity[]): void {
  const taken: { x: number; y: number; half: number }[] = [], k = camera.ppt;
  const rank = (e: Entity) => e.layer === "places" ? 0 : e.layer === "notes" ? 1 : e.layer === "buildings" ? 2 : 3;
  shown = shown.filter((e) => e.layer !== "plants");
  for (const e of [...shown].sort((a, b) => rank(a) - rank(b) || b.w * b.h - a.w * a.h)) {
    const need = e.layer === "places" ? 0.8 : e.layer === "notes" ? 6 : e.layer === "buildings" ? 14 : 24;
    if (k < need) continue;
    const r = rect(camera, size, e), x = r.x + r.w / 2, y = e.layer === "buildings" ? r.y + r.h + 8 : r.y + r.h / 2 + Math.max(14, k * 0.6);
    const half = drawName(g, e.name, x, y, true, "#fff", 12);
    if (taken.some((t) => Math.abs(t.x - x) < t.half + half + 4 && Math.abs(t.y - y) < 15)) continue;
    taken.push({ x, y, half });
    drawName(g, e.name, x, y, false, "#fff", 12);
  }
}

function outline(g: Ctx, camera: Camera, size: Size, e: Entity, color: string): void {
  const r = rect(camera, size, e), w = Math.max(10, r.w + 6), h = Math.max(10, r.h + 6);
  g.strokeStyle = color;
  g.lineWidth = 3;
  if (e.paint) {
    g.beginPath();
    for (const [ax, ay, bx, by] of outlineOf(e.cells!)) {
      const a = toScreen(camera, size, ax, ay), b = toScreen(camera, size, bx, by);
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
    }
    return g.stroke();
  }
  g.strokeRect(r.x + r.w / 2 - w / 2, r.y + r.h / 2 - h / 2, w, h);
}

export function drawThings(g: Ctx, world: World, camera: Camera, size: Size, look: Look): void {
  const a = toWorld(camera, size, -40, -40), b = toWorld(camera, size, size.w + 40, size.h + 40);
  const shown = world.entities
    .filter((e) => !look.hidden.has(e.layer) && !look.hidden.has(`${e.layer}/${e.type}`) && e.x <= b.x && e.y <= b.y && e.x + e.w >= a.x && e.y + e.h >= a.y)
    .sort((p, q) => LAYERS.indexOf(p.layer) - LAYERS.indexOf(q.layer));
  // plants are painted with the land: as things they are drawn only when lit
  for (const e of shown) e.layer === "plants" || (e.layer === "buildings" ? block(g, camera, size, e) : mark(g, camera, size, e));
  // over all the blocks, so that a neighbour hides none
  for (const e of shown) e.layer === "buildings" && goods(g, camera, size, e);
  if (look.highlight) {
    g.fillStyle = "rgba(10, 10, 10, .45)";
    g.fillRect(0, 0, size.w, size.h);
    for (const e of shown) {
      if (`${e.layer}/${e.type}` !== look.highlight) continue;
      e.layer === "buildings" ? block(g, camera, size, e) : mark(g, camera, size, e);
      e.layer === "buildings" && goods(g, camera, size, e);
      outline(g, camera, size, e, "#ff3df0");
    }
    if (look.highlight.startsWith("ways/")) drawWays(g, { ...world, ways: new Map([...world.ways].filter(([, w]) => `ways/${w.type}` === look.highlight)) }, camera, size, look);
  }
  names(g, camera, size, look.highlight ? shown.filter((e) => `${e.layer}/${e.type}` === look.highlight) : shown);
  if (look.selected) outline(g, camera, size, look.selected, "#ffd36b");
}
