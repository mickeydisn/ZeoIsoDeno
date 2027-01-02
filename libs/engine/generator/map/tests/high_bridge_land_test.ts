/** High bridges over the rivers of the maps of the game: every rule of the relief holds, and most rivers can be crossed. */
import { assert } from "@std/assert";
import { checkGrade } from "../../../game/tests/gradeCheck.ts";
import { gradeLine } from "../../../game/land/grade.ts";
import type { GameState, PathKind, Point } from "../../../game/types.ts";
import { parseMapFiles } from "../conf.ts";
import { GameLand } from "../land.ts";
import { landConf } from "../lands/lands.ts";
import { HIGH_DECK } from "../../../game/land/gradeTypes.ts";

const folder = (dir: string): Record<string, string> =>
  Object.fromEntries([...Deno.readDirSync(dir)].filter((e) => e.name.endsWith(".json")).map((e) => [e.name.replace(/\.json$/, ""), Deno.readTextFileSync(`${dir}/${e.name}`)]));
const plants = { models: folder("iso-config/asset-voxel-env/models"), sheets: folder("iso-config/asset-voxel-env/sheets") };
const base = parseMapFiles(folder("iso-config/generator-map/bois-vallee")).conf;

/** The lines from bank to bank, one tile of land at each end, over 2 to 12 tiles of water. */
function crossings(land: GameLand): Point[][] {
  const out: Point[][] = [];
  for (let y = -96; y < 96; y += 6) {
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      let line: Point[] = [];
      for (let i = -96; i < 96; i++) {
        const p = dx ? { x: i, y } : { x: y, y: i };
        if (land.wetTile(p.x, p.y)) {
          if (!line.length) line = [{ x: p.x - dx, y: p.y - dy }];
          line.push(p);
        } else if (line.length) {
          line.push(p);
          if (line.length > 3 && line.length < 15) out.push(line);
          line = [];
        }
      }
    }
  }
  return out;
}

Deno.test("high bridges over the rivers of 4 maps", () => {
  const s = { paths: {}, placed: [] } as unknown as GameState, count: Record<string, number> = {};
  let laid = 0, asked = 0;
  for (const code of ["vallee495", "V-4K7M2AB", "I-2345678", "M-ABCDEFG"]) {
    const land = new GameLand(landConf(base, code), plants, { earthworks: true }), ground = land.gradeLand(s);
    for (const line of crossings(land)) {
      for (const kind of ["earth", "rail"] as PathKind[]) {
        asked++;
        let cells = line, g = gradeLine(kind, cells, ground, { high: true });
        if (g.room && !g.room.stuck.length) g = gradeLine(kind, cells = g.room.line, ground, { high: true });
        if (g.refused) {
          count[`${kind} ${g.refused}`] = (count[`${kind} ${g.refused}`] ?? 0) + 1;
          continue;
        }
        laid++;
        checkGrade(kind, cells, ground, g);
        const wet = cells.filter((c) => land.wetTile(c.x, c.y));
        for (const c of wet) assert(g.decks!.find((d) => d.x === c.x && d.y === c.y)!.level >= ground.level(c.x, c.y) + HIGH_DECK);
      }
    }
  }
  assert(laid > asked / 2, `${laid} of ${asked} laid`);
});
