/**
 * What the list shows: the voxel species posed here, and the people and animals of the three games. The figures of Iso
 * game 2 are drawn by its own code (libs/engine/asset/isoLife), called here: no copy. Pure.
 */
import { type Beast, BEAST_CELL, beastAnims, BEASTS } from "@iso-engine/asset/isoLife/animals.ts";
import { astronautAnims, PERSON_CELL, type Trade, tradeAnims, TRADES } from "@iso-engine/asset/isoLife/people.ts";
import type { Anim, Cell } from "@iso-engine/asset/isoLife/sheet.ts";
import type { GameId } from "@iso-engine/registry/games.ts";
import type { Figure } from "@iso-engine/registry/gameUse.ts";
import { CAST, CAST_CELL, castAnims } from "../../../../../libs/3d/character/isoCast.ts";

export interface FigureItem {
  id: string;
  label: string;
  games: GameId[];
  heading: string;
  /** A species of the rigger, or a figure of a game. */
  species?: string;
  figure?: Figure;
}

export const speciesId = (name: string) => `species:${name}`;

/** `rendered`: the species the saved look has, which "Render all" draws: Iso game's player is made of those sheets. */
export function figureItems(species: { name: string; group: string }[], rendered: string, figures: Figure[], gameName: (id: GameId) => string): FigureItem[] {
  return [
    ...species.map((s): FigureItem => ({ id: speciesId(s.name), label: s.name, games: s.name === rendered ? ["game-iso"] : [], heading: `Posed here: ${s.group.toLowerCase()}`, species: s.name })),
    ...figures.map((f): FigureItem => ({ id: f.id, label: f.label, games: [f.game], heading: `${gameName(f.game)}: ${f.walks ? f.kind : "in its asset menu only"}`, figure: f })),
  ];
}

/** The gestures of a figure of Iso game 2 and their cell, as its sheet is baked from them; undefined: not one of its figures. */
export function lifeAnims(group = ""): { cell: Cell; anims: Anim[]; source: string } | undefined {
  const [, kind, name, sex] = /^life_(man|beast|vox)_([a-z]+)(?:_([fm]))?$/.exec(group) ?? [];
  if (kind === "beast" && BEASTS.includes(name as Beast)) return { cell: BEAST_CELL, anims: beastAnims(name as Beast), source: "libs/engine/asset/isoLife/animals.ts" };
  if (kind === "man" && name === "astronaut") return { cell: PERSON_CELL, anims: astronautAnims(), source: "libs/engine/asset/isoLife/people.ts" };
  if (kind === "man" && sex && TRADES.includes(name as Trade)) return { cell: PERSON_CELL, anims: tradeAnims(name as Trade, sex === "f"), source: "libs/engine/asset/isoLife/people.ts" };
  if (kind === "vox" && (CAST as readonly string[]).includes(name)) return { cell: CAST_CELL, anims: castAnims(name), source: "libs/3d/character/isoCast.ts" };
  return undefined;
}

/** "man_miner_f_walk" of the group "life_man_miner_f" -> "walk". */
export const gestureOf = (label: string, group: string) => label.slice(group.length - "life_".length + 1);
