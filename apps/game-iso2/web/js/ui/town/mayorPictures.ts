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

/** The scholar the scene shows as the mayor (play/people/mayorThings.ts), seen from the front. */
const portrait = (): string | null => worldPicture([{ label: `${castLabel("man_none_f_stand").replace(/_none_/, "_scholar_")}_SW`, x: 0, y: 0 }]);

/** Px of the view, and the tiles seen at least above and under the totem. */
const WIDE = 900, HIGH = 380, NEAR = 24, ROUND = 8;

/** Tiles from the totem to the farthest quarter, with a margin, by steps: the land is not drawn again for one tile. */
function reach(s: GameState, rules: Rules, at: Point): number {
  const far = quartersOf(s, rules).flatMap((p) => p.cells).reduce((n, c) => Math.max(n, Math.abs(c.y - at.y), Math.abs(c.x - at.x) * HIGH / WIDE), 0);
  return Math.max(NEAR, Math.ceil((far + ROUND) / ROUND) * ROUND);
}

let kept: { key: string; view: HTMLElement } | null = null;

/** The drawing of the map (libs/web/gameUi/map/), close round the totem, cut to a band. Kept until the city changes. */
function city(s: GameState, rules: Rules): HTMLElement | null {
  const hall = hallOf(s, rules);
  if (!hall) return null;
  const at = hall.cells[0], half = Math.ceil(reach(s, rules, at) * WIDE / HIGH);
  const key = `${s.seed}:${at.x},${at.y}:${half}:${s.placed.length}:${Object.keys(s.paths).length}:${growStamp(s.placed)}`;
  if (kept?.key === key) return kept.view;
  const view = Object.assign(document.createElement("canvas"), { className: "town-map", width: WIDE, height: HIGH });
  view.setAttribute("role", "img");
  view.setAttribute("aria-label", "La ville vue de haut");
  const whole = basePicture({ ...mapData(s, rules), home: at, half }, s, rules, WIDE);
  view.getContext("2d")!.drawImage(whole, 0, (HIGH - WIDE) / 2);
  kept = { key, view };
  return view;
}

/** The quarter grown (tools/quarterThumbs.ts); without one, the picture of the building menu. */
const quarter = (def: BuildDef): string => thumbs.includes(def.id) ? `img/quarters/${def.id}.png` : buildIconUrl(def);

export const GAME_PICTURES: MayorPictures = { portrait, quarter, city };
