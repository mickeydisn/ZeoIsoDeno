/** A small village with the real sheets (life_* and Single_*): what the game will look like. */
import { JOIN, type SceneDir, type SceneThing } from "@iso-game/protocol/scene.ts";

type Row = [label: string, x: number, y: number, w: number, h: number, dir: SceneDir];
const BUILDINGS: Row[] = [
  ["grande_halle", 2, 3, 4, 4, "SW"], ["charpentier", -3, 3, 3, 3, "SE"], ["cabane_a", -7, 3, 2, 3, "NE"], ["hutte", -6, -3, 2, 2, "SW"],
  ["hutte_tipi", -3, -4, 2, 2, "SE"], ["feu_de_camp", -3, -1, 1, 1, "NE"], ["bas_fourneau", 3, -3, 2, 2, "SW"], ["capsule", 6, -5, 2, 2, "SE"],
  ["grenier", -8, 7, 3, 3, "SE"], ["tas_de_bois", -4, 2, 1, 1, "SW"],
];
const PEOPLE: Row[] = [
  ["man_builder_m_walk", -1, 0, 1, 1, "E"], ["man_smith_f_stand", 2, -3, 1, 1, "S"], ["man_carrier_m_walk", 3, 0, 1, 1, "SW"],
  ["man_farmer_f_walk", -5, 0.4, 1, 1, "NE"], ["man_none_m_stand", -2, -2, 1, 1, "W"], ["veh_charrette", 5, 0, 1, 1, "NE"], ["beast_sheep_stand", -7, -6, 1, 1, "E"],
  ["man_cook_f_stand", 1, 4, 1, 1, "SW"], ["man_miner_m_walk", 7, 3, 1, 1, "NW"],
];

export function realVillage(): SceneThing[] {
  const things: SceneThing[] = [];
  for (let v = -9; v <= 9; v++) {
    const joins = JOIN.NE | JOIN.SW | (v === -1 ? JOIN.NW | JOIN.SE : 0);
    things.push({ kind: "ground", id: `road${v}`, look: "road", x: v, y: 0, joins });
    if (v && v < 8) things.push({ kind: "ground", id: `lane${v}`, look: "road", x: -1, y: v, joins: JOIN.NW | JOIN.SE });
  }
  for (const [label, x, y, w, h, dir] of BUILDINGS) things.push({ kind: "sprite", id: label, label: `bld_${label}`, x, y, w, h, dir });
  for (const [label, x, y, w, h, dir] of PEOPLE) things.push({ kind: "sprite", id: label, label, x, y, w, h, dir, fps: label.includes("walk") ? 8 : undefined });
  things.push({ kind: "sprite", id: "player", label: "man_astronaut_walk", x: 0, y: -1, w: 1, h: 1, dir: "SE", fps: 8 });
  return things;
}
