/**
 * Where the browser trial of the canals plays (canal.ts): on the map of the kept games, a river with room on its two banks
 * for a rail on a high bridge (along x at `y`), for a path (along y at `px`) and for a canal that leaves the river
 * (along x at `cy`) and crosses it. Asked of the rules' own land, so what is found can be laid.
 */
import type { GameState, Point } from "../../../libs/engine/game/types.ts";
import { GameLand } from "../../../libs/engine/generator/map/land.ts";
import { parseMapFiles } from "../../../libs/engine/generator/map/conf.ts";
import { landConf } from "../../../libs/engine/generator/map/lands.ts";
import { findWaterway } from "../../../libs/engine/game/waterway.ts";

const folder = (dir: string) => Object.fromEntries([...Deno.readDirSync(dir)].filter((f) => f.name.endsWith(".json")).map((f) => [f.name.slice(0, -5), Deno.readTextFileSync(`${dir}/${f.name}`)]));
export interface Site {
  rail: [Point, Point];
  path: [Point, Point];
  canal: [Point, Point];
  /** Two places beside the river, up and down the bridge. */
  ports: [Point, Point];
}

/** The map of the kept games. */
export function loadLand(): GameLand {
  const plants = { models: folder("iso-config/asset-voxel-env/models"), sheets: folder("iso-config/asset-voxel-env/sheets") };
  return new GameLand(landConf(parseMapFiles(folder("iso-config/generator-map/bois-vallee")).conf, "vallee495"), plants, { earthworks: true });
}

export function findSite(s: GameState): Site | null {
  const land = loadLand();
  const row = (a: number, b: number, y: number) => Array.from({ length: b - a + 1 }, (_, i) => ({ x: a + i, y })), col = (x: number, a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => ({ x, y: a + i }));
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
      for (const cy of [y + 9, y - 9, y + 12, y - 12]) {
        let cx = x + w - 3;
        while (cx < x + w + 6 && !(land.wetTile(cx, cy) && !land.wetTile(cx + 1, cy))) cx++;
        const canal = row(cx + 1, cx + 11, cy), px = cx + 6, path = col(px, cy - 4, cy + 4);
        if (!land.wetTile(cx, cy) || rocky(canal) || rocky(path) || path.some((t) => land.wetTile(t.x, t.y))) continue;
        const laid = { ...empty, paths: Object.fromEntries(path.map((t) => [`${t.x},${t.y}`, "gravel" as const])) }, plan = land.view.canal!(canal, laid, true);
        if (plan.refused || plan.dug.length < 11 || plan.dug[0].from - plan.level > 2) continue;
        const a = { x, y: y - 34 }, b = { x, y: y + 34 }, nav = land.view.navigable, stop = new Set(row(x, x + w - 1, y).map((t) => `${t.x},${t.y}`));
        // the only way of the boat goes under the bridge
        if (!findWaterway(a, b, nav) || findWaterway(a, b, nav, stop)) continue;
        return { rail: [line[0], line.at(-1)!], path: [path[0], path.at(-1)!], canal: [canal[0], canal.at(-1)!], ports: [a, b] };
      }
    }
  }
  return null;
}

if (import.meta.main) console.log(JSON.stringify(findSite({} as GameState)));
