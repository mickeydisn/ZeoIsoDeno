/// <reference lib="dom" />
/** The pictures of the tab "Maire", all of the game: the mayor himself, the quarters, the city seen from above. */
import type { BuildDef, Rules, GameState, Point } from "@iso-engine/game/types.ts";
import { growStamp } from "@iso-engine/game/growing/growing.ts";
import { hallOf, quartersOf } from "@iso-engine/game/cityMayor/hall.ts";
import { buildIconUrl } from "../../../../../../libs/web/gameUi/pictures/buildIcons.ts";
import { worldPicture } from "../../../../../../libs/web/gameUi/pictures/buildPictures.ts";
import { mapData } from "../../../../../../libs/web/gameUi/map/mapData.ts";
import { basePicture } from "../../../../../../libs/web/gameUi/map/basePicture.ts";
import { castLabel } from "../../play/people/cast.ts";
import thumbs from "./mayorThumbs.json" with { type: "json" };

export interface MayorPictures {
  /** Null while the picture is made. */
  portrait(): string | null;
  quarter(def: BuildDef): string;
  /** Null: no view of the city on this page. */
  city(s: GameState, rules: Rules): HTMLElement | null;
}

/** The mayor of the scene (play/people/mayorThings.ts), seen from the front. */
export const portrait = (): string | null => worldPicture([{ label: `${castLabel("man_mayor_m_stand")}_SW`, x: 0, y: 0 }]);

/** Px of the view: its width, and the heights it may take to fit the shape of the town. */
const WIDE = 900, LOW = 380, HIGH = 560;
/** Tiles: kept round the town, the least that is seen above and under, the steps the frame moves by. */
const ROUND = 8, NEAR = 48, STEP = 16;
/** A quarter farther than this from the rest of the town is an outpost: framed with it, the town would be a dot. */
const APART = 24;
/** Points of land on a side: a background, drawn under the town in a few tens of ms. */
const LAND = 128;

export interface Frame {
  home: Point;
  /** Half of the side of the square of land drawn, in tiles (across the width of the view). */
  half: number;
  height: number;
}

/** What is shown: the quarters that hold together round the totem, as large as they fit. */
export function frame(at: Point, quarters: Point[][]): Frame {
  const box = (c: Point[]) => c.reduce((b, p) => [Math.min(b[0], p.x), Math.max(b[1], p.x), Math.min(b[2], p.y), Math.max(b[3], p.y)], [Infinity, -Infinity, Infinity, -Infinity]);
  const gap = (a: number[], b: number[]) => Math.max(a[0] - b[1], b[0] - a[1], a[2] - b[3], b[2] - a[3], 0);
  const town = [box([at])], rest = quarters.filter((c) => c.length).map(box);
  for (let found = true; found;) {
    found = false;
    for (let i = rest.length - 1; i >= 0; i--) if (town.some((t) => gap(t, rest[i]) <= APART)) town.push(...rest.splice(i, 1)), found = true;
  }
  const [x0, x1, y0, y1] = box(town.flatMap(([a, b, c, d]) => [{ x: a, y: c }, { x: b, y: d }]));
  const up = (v: number) => Math.ceil(v / STEP) * STEP, wide = x1 - x0 + 2 * ROUND, tall = Math.max(NEAR, y1 - y0 + 2 * ROUND);
  const height = Math.round(Math.min(HIGH, Math.max(LOW, WIDE * tall / wide)));
  const home = { x: Math.round((x0 + x1) / 2 / STEP) * STEP, y: Math.round((y0 + y1) / 2 / STEP) * STEP };
  return { home, half: up(Math.max(wide, tall * WIDE / height) / 2 + STEP / 2), height };
}

let kept: { key: string; view: HTMLCanvasElement } | null = null;

/** The drawing of the map (libs/web/gameUi/map/), cut to the town. Kept until the city changes. */
function city(s: GameState, rules: Rules): HTMLElement | null {
  const hall = hallOf(s, rules);
  if (!hall) return null;
  const { home, half, height } = frame(hall.cells[0], quartersOf(s, rules).map((p) => p.cells));
  const key = `${s.seed}:${home.x},${home.y}:${half}:${height}:${s.placed.length}:${Object.keys(s.paths).length}:${growStamp(s.placed)}`;
  if (kept?.key === key) return kept.view;
  const view = Object.assign(document.createElement("canvas"), { className: "town-map", width: WIDE, height });
  view.setAttribute("role", "img");
  view.setAttribute("aria-label", "La ville vue de haut");
  const draw = () => view.getContext("2d")!.drawImage(basePicture(mapData(s, rules, { home, half }), s, rules, WIDE, LAND), 0, (height - WIDE) / 2);
  // the town that grows keeps its last picture until the next one; the first one comes after the tab is on the screen
  if (kept) view.getContext("2d")!.drawImage(kept.view, 0, 0, WIDE, height);
  requestAnimationFrame(() => setTimeout(draw));
  kept = { key, view };
  return view;
}

/** The quarter grown (tools/quarterThumbs.ts); without one, the picture of the building menu. */
const quarter = (def: BuildDef): string => thumbs.includes(def.id) ? `img/quarters/${def.id}.png` : buildIconUrl(def);

export const GAME_PICTURES: MayorPictures = { portrait, quarter, city };
