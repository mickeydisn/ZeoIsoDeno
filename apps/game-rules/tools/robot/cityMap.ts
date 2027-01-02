/**
 * The town seen from above, as a PNG, for an agent that looks for bad ways: detours, quarters cut off, jams.
 * Paths are darker where more goes over them; quarters and their parts are coloured by use and numbered.
 *
 *   deno run -A --no-lock apps/game-rules/tools/robot/cityMap.ts <game.json> <out.png> [land code]
 */
import { trafficAt } from "../../../../libs/engine/game/conf.ts";
import { parse } from "../../../../libs/engine/game/saves/save.ts";
import type { BuildDef, GameState, PathTile, Placed, Point, Rules } from "../../../../libs/engine/game/types.ts";
import { encodePng } from "../../../../libs/engine/raster/png.ts";
import { Raster } from "../../../../libs/engine/raster/raster.ts";
import { LAND, playRules } from "../../../../libs/server/play/playRules.ts";
import { realWorld } from "../../../../libs/server/play/world.ts";

type Rgb = readonly [number, number, number];

/** Farther than this from the town centre, a place does not set the frame: a mark on the edge says where it is. */
const FAR = 130;
const MARGIN = 6, BIG_SIDE = 1300, LEGEND = 108;

const GROUND: Rgb = [236, 232, 214], WATER: Rgb = [176, 210, 238], INK: Rgb = [25, 25, 25], WHITE: Rgb = [255, 255, 255];

type Use = "home" | "store" | "relay" | "craft" | "harvest" | "school" | "other";

const USES: Record<Use, { color: Rgb; word: string }> = {
  home: { color: [214, 69, 65], word: "MAISONS" },
  store: { color: [138, 79, 189], word: "RESERVES" },
  relay: { color: [236, 64, 180], word: "RELAIS" },
  craft: { color: [44, 108, 200], word: "ATELIERS" },
  harvest: { color: [62, 150, 64], word: "RECOLTE MINES" },
  school: { color: [0, 168, 180], word: "SAVOIR" },
  other: { color: [125, 125, 125], word: "RESTE" },
};

const PATHS: Record<string, { color: Rgb; word: string }> = {
  true: { color: [233, 170, 70], word: "PLANCHES" },
  earth: { color: [180, 130, 85], word: "TERRE" },
  stone: { color: [150, 150, 160], word: "PIERRE" },
  gravel: { color: [200, 186, 100], word: "GRAVIER" },
};
const OTHER_PATH = { color: [70, 70, 80] as Rgb, word: "AUTRE" };
const pathOf = (kind: PathTile) => PATHS[String(kind)] ?? OTHER_PATH;

/** 3x5 pixel letters, row by row, 3 bits a row. */
const FONT: Record<string, string> = {
  "0": "75557", "1": "26227", "2": "71747", "3": "71717", "4": "55711", "5": "74717", "6": "74757", "7": "71111",
  "8": "75757", "9": "75717", A: "25755", B: "65656", C: "34443", D: "65556", E: "74647", F: "74644", G: "34553",
  H: "55755", I: "72227", J: "11152", K: "55655", L: "44447", M: "57755", N: "65555", O: "25552", P: "65644",
  Q: "25563", R: "65655", S: "34216", T: "72222", U: "55557", V: "55552", W: "55775", X: "55255", Y: "55222",
  Z: "71247", "=": "07070", "+": "02720", " ": "00000",
};

function box(img: Raster, x: number, y: number, w: number, h: number, c: Rgb): void {
  for (let py = Math.max(0, y); py < Math.min(img.height, y + h); py++) {
    for (let px = Math.max(0, x); px < Math.min(img.width, x + w); px++) img.data.set([c[0], c[1], c[2], 255], (py * img.width + px) * 4);
  }
}

const textWidth = (text: string, size: number) => (text.length * 4 - 1) * size;

/** Writes `text` with its top left at x, y; `halo` draws an outline of that colour first. */
function write(img: Raster, text: string, x: number, y: number, size: number, c: Rgb = INK, halo?: Rgb): void {
  const dots = (grow: number, color: Rgb) =>
    [...text].forEach((ch, i) => {
      const rows = FONT[ch] ?? FONT[" "];
      for (let row = 0; row < 5; row++) {
        for (let col = 0; col < 3; col++) {
          if (Number(rows[row]) & (4 >> col)) box(img, x + (i * 4 + col) * size - grow, y + row * size - grow, size + grow * 2, size + grow * 2, color);
        }
      }
    });
  if (halo) dots(Math.max(2, size >> 1), halo);
  dots(0, c);
}

function useOfBuild(def: BuildDef | undefined): Use {
  if (!def) return "other";
  if (def.houses) return "home";
  if (def.school) return "school";
  if (def.workshop) return "craft";
  if (def.extractor || def.planter || def.herd) return "harvest";
  if (def.role === "relay") return "relay";
  if (def.role === "depot") return "store";
  return "other";
}

/** A quarter says its use in its id (grow_home2): its role alone does not (a research quarter is a depot). */
const QUARTER_USE: Record<string, Use> = { home: "home", store: "store", craft: "craft", harvest: "harvest", mine: "harvest", stone: "harvest", farm: "harvest", research: "school" };

const useOf = (p: Placed, rules: Rules): Use =>
  (p.grow && !p.part ? QUARTER_USE[/^grow_([a-z]+)/.exec(p.build)?.[1] ?? ""] : undefined) ?? useOfBuild(rules.builds.find((b) => b.id === p.build));

const cellsOf = (p: Placed): Point[] => (p.cells.length ? p.cells : [p]);

function middle(cells: Point[]): Point {
  const sum = cells.reduce((a, c) => ({ x: a.x + c.x, y: a.y + c.y }), { x: 0, y: 0 });
  return { x: sum.x / cells.length, y: sum.y / cells.length };
}

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t)) as unknown as Rgb;

export async function cityMap(s: GameState, rules: Rules, water?: (x: number, y: number) => boolean): Promise<Uint8Array> {
  const centre: Point = s.home ?? s.placed[0] ?? { x: 0, y: 0 };
  const dist = (p: Point) => Math.hypot(p.x - centre.x, p.y - centre.y);
  const paths = Object.entries(s.paths).map(([key, kind]) => {
    const [x, y] = key.split(",").map(Number);
    return { x, y, kind, load: trafficAt(s, rules, key) };
  });
  const framed: Point[] = [...s.placed.flatMap(cellsOf), ...paths].filter((p) => dist(p) <= FAR);
  if (!framed.length) framed.push(centre);
  const xs = framed.map((p) => p.x), ys = framed.map((p) => p.y);
  const x0 = Math.floor(Math.min(...xs)) - MARGIN, y0 = Math.floor(Math.min(...ys)) - MARGIN;
  const cols = Math.ceil(Math.max(...xs)) + MARGIN - x0 + 1, rows = Math.ceil(Math.max(...ys)) + MARGIN - y0 + 1;
  const n = Math.max(2, Math.floor(BIG_SIDE / Math.max(cols, rows)));
  const mapW = cols * n, mapH = rows * n;
  const img = new Raster(Math.max(mapW, 1100), mapH + LEGEND);
  box(img, 0, 0, img.width, img.height, WHITE);
  const left = (img.width - mapW) >> 1;
  const px = (x: number) => left + Math.round((x - x0) * n), py = (y: number) => Math.round((y - y0) * n);
  const inside = (p: Point) => p.x >= x0 && p.y >= y0 && p.x < x0 + cols && p.y < y0 + rows;
  const tile = (p: Point, c: Rgb) => inside(p) && box(img, px(p.x), py(p.y), n, n, c);

  for (let y = y0; y < y0 + rows; y++) for (let x = x0; x < x0 + cols; x++) tile({ x, y }, water?.(x, y) ? WATER : GROUND);

  // the ground of the quarters in a pale tint, then the paths, then the parts and lone buildings in full colour
  const quarters = s.placed.filter((p) => p.grow && !p.part);
  for (const q of quarters) for (const c of cellsOf(q)) tile(c, mix(GROUND, USES[useOf(q, rules)].color, 0.45));
  // the busiest twentieth of the tiles is drawn darkest
  const loads = paths.map((p) => p.load).filter((v) => v > 0).sort((a, b) => a - b);
  const busy = loads[Math.floor(loads.length * 0.95)] ?? 1;
  for (const p of paths) tile(p, mix(pathOf(p.kind).color, [40, 0, 0], 0.85 * Math.min(1, p.load / busy)));
  for (const p of s.placed) if (p.part || !p.grow) for (const c of cellsOf(p)) tile(c, USES[useOf(p, rules)].color);

  // the numbers of the quarters, moved down when one would cover another
  const taken: { x: number; y: number; w: number }[] = [];
  const size = 4, high = 5 * size;
  for (const q of quarters) {
    const m = middle(cellsOf(q));
    if (!inside(m)) continue;
    const text = String(q.id), w = textWidth(text, size);
    const x = px(m.x) - (w >> 1);
    let y = py(m.y) - (high >> 1);
    while (taken.some((t) => Math.abs(t.y - y) < high + 6 && x < t.x + t.w + 6 && t.x < x + w + 6)) y += high + 6;
    taken.push({ x, y, w });
    write(img, text, x, y, size, INK, WHITE);
  }

  // places too far for the frame: a red square on the edge, towards them, with the number and the distance
  for (const p of s.placed.filter((q) => !q.part && !inside(middle(cellsOf(q))))) {
    const m = middle(cellsOf(p)), dx = m.x - centre.x, dy = m.y - centre.y;
    const cx = px(centre.x), cy = py(centre.y);
    const t = Math.min((dx > 0 ? left + mapW - 12 - cx : left + 12 - cx) / (dx * n || 1e-9), (dy > 0 ? mapH - 12 - cy : 12 - cy) / (dy * n || 1e-9));
    const ex = Math.round(cx + dx * n * t), ey = Math.round(cy + dy * n * t);
    box(img, ex - 10, ey - 10, 20, 20, INK);
    box(img, ex - 8, ey - 8, 16, 16, USES[useOf(p, rules)].color);
    const text = `${p.id} A ${Math.round(dist(m))} CASES`, w = textWidth(text, 3);
    const tx = Math.min(Math.max(ex - (w >> 1), left + 6), left + mapW - w - 6);
    write(img, text, tx, ey > mapH / 2 ? ey - 32 : ey + 18, 3, INK, WHITE);
  }

  // legend
  let x = 16, y = mapH + 16;
  const entry = (color: Rgb, word: string) => {
    const w = 26 + textWidth(word, 3);
    if (x + w > img.width - 16) x = 16, y += 28;
    box(img, x, y, 18, 18, INK);
    box(img, x + 2, y + 2, 14, 14, color);
    write(img, word, x + 26, y + 2, 3);
    x += w + 26;
  };
  for (const u of Object.values(USES)) entry(u.color, u.word);
  entry(WATER, "EAU");
  x = 16, y += 30;
  for (const k of new Set(paths.map((p) => pathOf(p.kind)))) entry(k.color, k.word);
  entry(mix(PATHS.earth.color, [40, 0, 0], 0.85), "FONCE = TRES PASSANT");
  x = 16, y += 30;
  box(img, x, y + 6, 20 * n, 4, INK);
  box(img, x, y, 3, 16, INK);
  box(img, x + 20 * n - 3, y, 3, 16, INK);
  write(img, "20 CASES", x + 20 * n + 14, y + 1, 3);
  write(img, "GRAND NUMERO = QUARTIER   COULEUR PALE = SON SOL", x + 20 * n + 150, y + 1, 3);
  return await encodePng(img);
}

if (import.meta.main) {
  const [game, out, code] = Deno.args;
  if (!game || !out) throw new Error("use: cityMap.ts <game.json> <out.png> [land code]");
  const rules = await playRules();
  const { state } = parse((JSON.parse(await Deno.readTextFile(game)) as { save: string }).save);
  if (!state) throw new Error(`the save of ${game} does not read`);
  const world = realWorld(rules, undefined, undefined, code ?? LAND);
  await Deno.writeFile(out, await cityMap(state, rules, world.water));
}
