/**
 * Where the browser trial of the works on the water plays (ouvrages.ts): on the map of the kept games, a river with room
 * on its two banks for a rail on a high bridge (along x). Asked of the rules' own land, so what is found can be laid.
 */
import type { GameState, Point } from "../../libs/engine/game/types.ts";
import { GameLand } from "../../libs/engine/generator/map/land.ts";
import { parseMapFiles } from "../../libs/engine/generator/map/conf.ts";
import { landConf } from "../../libs/engine/generator/map/lands/lands.ts";

const folder = (dir: string) => Object.fromEntries([...Deno.readDirSync(dir)].filter((f) => f.name.endsWith(".json")).map((f) => [f.name.slice(0, -5), Deno.readTextFileSync(`${dir}/${f.name}`)]));
export interface Site {
  rail: [Point, Point];
}

/** The map of the kept games. */
export function loadLand(): GameLand {
  const plants = { models: folder("iso-config/asset-voxel-env/models"), sheets: folder("iso-config/asset-voxel-env/sheets") };
  return new GameLand(landConf(parseMapFiles(folder("iso-config/generator-map/bois-vallee")).conf, "vallee495"), plants, { earthworks: true });
}

export function findSite(s: GameState): Site | null {
  const land = loadLand();
  const row = (a: number, b: number, y: number) => Array.from({ length: b - a + 1 }, (_, i) => ({ x: a + i, y }));
  const empty = { ...s, paths: {}, bridges: {}, placed: [], earth: {}, ramps: {}, towns: [] } as GameState;
  const rocky = (l: Point[]) => l.some((t) => !land.wetTile(t.x, t.y) && land.blocked([t]));
  for (let y = -200; y <= 200; y += 3) {
    for (let x = -200; x <= 200; x++) {
      if (!land.wetTile(x, y) || land.wetTile(x - 1, y)) continue;
      let w = 1;
      while (w < 8 && land.wetTile(x + w, y)) w++;
      if (w < 3 || w > 6) continue;
      const line = row(x - 16, x + w + 15, y);
      if (line.filter((t) => land.wetTile(t.x, t.y)).length !== w || rocky(line)) continue;
      const g = land.view.grade!("rail", line, empty, { high: true });
      if (g.refused || g.decks!.length < w || g.decks!.length > w + 2) continue;
      return { rail: [line[0], line.at(-1)!] };
    }
  }
  return null;
}

if (import.meta.main) console.log(JSON.stringify(findSite({} as GameState)));
