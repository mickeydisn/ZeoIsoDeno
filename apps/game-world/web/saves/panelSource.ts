/** A row of the saves panel (libs/web/saves) as the map reads it. */
import type { Iso1Content, Iso2Content, SaveContent as Saved } from "../../../../libs/engine/saves/format.ts";
import type { Entry } from "../../../../libs/web/saves/entries.ts";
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

export function panelSource(e: Entry): SaveSource {
  return {
    id: e.key,
    game: e.game === "iso2" ? "iso2" : "iso",
    name: e.name,
    date: e.date ?? null,
    facts: [],
    read: async () => {
      const { land, content } = await e.content!();
      return view(e.game, land.id, content);
    },
  };
}
