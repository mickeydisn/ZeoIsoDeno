/// <reference lib="dom" />
/** A save could not be written: the player is told, and can keep the game in a file. */
import { serialize } from "@iso-engine/game/saves/save.ts";
import { fileName } from "../games/saves.ts";
import type { GameSession, SaveTrouble } from "../games/session.ts";
import { download, showProblem } from "./errorScreen.ts";

export function saveProblem(trouble: SaveTrouble, session: GameSession): void {
  const file = { label: "Enregistrer dans un fichier", run: () => download(fileName(session.worldId), serialize(session.state)) };
  const here = { label: "Continuer ici", run: () => void session.takeOver() };
  showProblem(trouble, "", document.body, undefined, trouble === "tabs" ? [file, here] : [file]);
}
