/** A line of the saves panel (libs/web/saves) as the map reads it: its file, or the browser's game when newer. */
import type { Iso1Content, Iso2Content, SaveContent as Saved } from "../../../../libs/engine/saves/format.ts";
import type { SavesClient } from "../../../../libs/web/saves/client.ts";
import type { Row } from "../../../../libs/web/saves/rows.ts";
import { deltaData } from "@iso-engine/world/model.ts";
import type { SaveContent, SaveSource } from "./source.ts";
import { readServerState, readServerWorld } from "./serverWorlds.ts";

async function view(game: "iso1" | "iso2", world: string, content: Saved): Promise<SaveContent> {
  if (game === "iso2") return { kind: "game", text: JSON.stringify((content as Iso2Content).save) };
  const tiles = (content as Iso1Content).chunks.flatMap((c) => c.deltas.map((d) => ({ x: d.x as number, y: d.y as number, data: deltaData(d) })));
  // another world than the main one has its own map, told by the server
  const own = world !== "default" && (await readServerState()).worlds.some((w) => w.name === world);
  return { kind: "tiles", tiles, files: own ? (await readServerWorld(world)).files : null };
}

export function panelSource(row: Row, client: SavesClient): SaveSource {
  const { file, browser } = row, mine = !!browser && (!file || row.where === "browser-newer");
  const game = row.game, land = (file ?? browser!).land;
  return {
    id: file ? `save:${file.id}` : browser!.key,
    game: game === "iso2" ? "iso2" : "iso",
    name: file?.name ?? browser!.name,
    date: file ? Date.parse(file.updated) : null,
    facts: [],
    read: async () => view(game, land.id, mine ? browser!.content : (await client.read(game, file!.id)).content),
  };
}
