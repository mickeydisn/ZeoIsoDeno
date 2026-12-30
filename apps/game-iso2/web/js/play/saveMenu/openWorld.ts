/**
 * `?monde=<round>/<land>/<moment>`: a test world (libs/server/play/testWorlds.ts) put in this browser as a game of its
 * own, the way a save is loaded: the game it replaces on that land is kept as a named save. The test file is only read.
 */
import { keepCurrent, keptCopyName } from "../../../../../../libs/web/saves/flow.ts";
import { landOfId } from "../../../../../../libs/web/saves/browserIso2.ts";
import { browserContext, gameSaves } from "../../../../../../libs/web/saves/gameSaves.ts";

export async function openTestWorld(): Promise<void> {
  const url = new URL(location.href), id = url.searchParams.get("monde");
  if (!id) return;
  // gone before anything else: a reload does not copy again
  url.searchParams.delete("monde");
  history.replaceState(null, "", url);
  const r = await fetch(`./api/worlds/save?id=${encodeURIComponent(id)}`), got = await r.json() as { name: string; text: string; error?: string };
  if (!r.ok) throw new Error(got.error ?? `erreur ${r.status}`);
  const save = JSON.parse(got.text), land = landOfId(save.world.id), context = browserContext();
  const name = `Test : ${got.name}`, copy = await keepCurrent(context.saves, { key: id, game: "iso2", land, content: { save }, name }, name);
  await gameSaves("iso2", context).load(copy.id, { keptName: keptCopyName(name).replace("Before loading", "Avant de charger") });
}
