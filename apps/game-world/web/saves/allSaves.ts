/** Every save of the games, from the browser and the server, as one list of `SaveSource`. */
import type { KeyedStore } from "../../../../libs/web/gameUi/packedStore.ts";
import type { Rules } from "@iso-engine/game/types.ts";
import type { SaveSource } from "./source.ts";
import { iso2Store, listIso2 } from "./iso2Saves.ts";
import { type Idb, listBrowserWorlds, readBrowserTiles } from "./browserWorlds.ts";
import { readServerState, readServerTiles, readServerWorld, type ServerState } from "./serverWorlds.ts";

/** The world of Iso game 2's creation page (apps/game-iso2/web/js/main.ts). */
const CREATION = "iso2";

export interface Lists {
  saves: SaveSource[];
  problems: string[];
}

export async function allSaves(raw: KeyedStore, idb: Idb, rules: Rules | null): Promise<Lists> {
  const saves: SaveSource[] = [], problems: string[] = [];
  const attempt = async (what: string, run: () => unknown) => {
    try {
      await run();
    } catch (e) {
      console.warn(what, e);
      problems.push(`${what}: ${(e as Error).message}`);
    }
  };
  let server: ServerState = { worlds: [], configs: {} };
  await attempt("Server worlds not read", async () => server = await readServerState());
  await attempt("Iso game 2 saves not read", () => saves.push(...listIso2(iso2Store(raw), rules)));
  await attempt("Browser worlds not read", async () => {
    for (const w of await listBrowserWorlds(idb)) {
      const creation = w.world === CREATION;
      saves.push({
        id: `browser:${w.db}`,
        game: creation ? "iso2" : "iso",
        name: w.world === "default" ? "Main world" : creation ? "Creation mode world" : w.world,
        date: w.date,
        facts: [`${w.tiles.toLocaleString("en")} saved tiles`, `${w.chunks} chunks`],
        read: async () => ({
          kind: "tiles",
          tiles: await readBrowserTiles(idb, w.db),
          files: server.worlds.some((s) => s.name === w.world) && w.world !== "default" ? (await readServerWorld(w.world)).files : null,
        }),
      });
    }
  });
  for (const w of server.worlds) {
    saves.push({
      id: `server:${w.name}`,
      game: "server",
      name: w.isDefault ? "Server copy of the main world" : w.name,
      date: Date.parse(w.createdAt) || null,
      facts: [`${w.tiles.toLocaleString("en")} saved tiles`, w.file],
      read: async () => {
        const world = await readServerWorld(w.name);
        return { kind: "tiles", tiles: await readServerTiles(world), files: world.files };
      },
    });
  }
  return { saves, problems };
}
