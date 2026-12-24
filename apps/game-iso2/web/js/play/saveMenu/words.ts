/** What the save windows say, in French. Pure: no page. */
import { saveFacts } from "../../../../../../libs/engine/saves/check.ts";
import { contentHash, type SaveContent, type SaveMeta } from "../../../../../../libs/engine/saves/format.ts";
import type { Land } from "../../../../../../libs/engine/saves/format.ts";
import { landName } from "../../../../../../libs/web/gameUi/start/gamesList.ts";
import { ApiError } from "../../../../../../libs/web/saves/client.ts";

export const NAME_MAX = 80;

export const NO_STORAGE =
  "Ce navigateur ne permet pas d'enregistrer des parties par leur nom (stockage refusé). «\u00a0Continuer\u00a0», les sauvegardes automatiques et l'export/import restent dans «\u00a0Sauvegardes\u00a0».";

export const WHERE = "Les parties nommées sont enregistrées dans ce navigateur.";
/** Under "Mes parties". */
export const WHERE_LIST = "Ces parties sont dans ce navigateur ; celles du serveur y sont apportées depuis Game World.";
/** The app where saves are managed and synchronized (apps/game-world). */
export const MANAGE = { label: "Les gérer et les synchroniser", href: "/game-world/" };

const many = (n: number, word: string) => `${n}\u00a0${word}${n > 1 ? "s" : ""}`;

export const landWords = (land: Land): string => `${land.code ? landName(land.code) : land.id}${land.free ? " · Tout débloqué" : ""}`;

export const factWords = (facts: Record<string, number>): string =>
  `âge ${facts.age}, jour ${facts.day} · ${many(facts.buildings, "bâtiment")} · ${many(facts.people, "habitant")}`;

export const dateWords = (iso: string | number): string => new Date(iso).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });

/** The copies a load keeps pile up: said from this many on. */
export const MANY_COPIES = 6;
export const copiesWords = (copies = 0): string =>
  copies < MANY_COPIES ? "" : ` Tu as ${copies}\u00a0copies d'avant chargement\u00a0: tu peux en supprimer (lien «\u00a0${MANAGE.label}\u00a0»).`;

/** The name of the copy a load keeps (given to `load`, and said before). */
export const keptName = (loading: string, now = new Date()): string =>
  `Avant de charger ${loading.slice(0, 40)} (${now.toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })})`;

/** The name proposed for the game in progress. */
export function proposal(land: Land, content: SaveContent | undefined): string {
  if (!content) return "Ma partie";
  const { age, day } = saveFacts("iso2", land, content);
  return `${landWords(land)}, âge ${age}, jour ${day}`.slice(0, NAME_MAX);
}

const sameLand = (a: Land, b: Land) => a.id === b.id && !!a.free === !!b.free;

/**
 * What becomes of the game this browser holds on the land of `target` when `target` is loaded
 * (`held`: its content, absent when there is none; `playing`: the land of the game in progress;
 * `copy`: the name it would be kept under).
 */
export function keptWords(target: Pick<SaveMeta, "land" | "hash">, held: SaveContent | undefined, saves: SaveMeta[], playing: Land | null, copy: string): string {
  const elsewhere = playing && !sameLand(playing, target.land);
  const stays = elsewhere ? " Ta partie en cours est sur une autre carte : elle reste dans «\u00a0Mes parties\u00a0»." : "";
  if (!held) return `Ce navigateur n'a pas de partie sur cette carte : rien n'est remplacé.${stays}`;
  const what = elsewhere ? "La partie gardée sur cette carte" : "La partie en cours";
  const hash = contentHash(held);
  if (hash === target.hash) return `${what} est la même que cette sauvegarde\u00a0: rien n'est perdu.${stays}`;
  const same = saves.find((s) => s.kind === "named" && s.hash === hash && sameLand(s.land, target.land));
  if (same) return `${what} est déjà sauvegardée sous «\u00a0${same.name}\u00a0» : rien n'est perdu.${stays}`;
  return `${what} est d'abord gardée dans tes sauvegardes, sous le nom «\u00a0${copy}\u00a0».${stays}`;
}

/** The question before a row is erased, then what goes. `continued`: the one "Continuer" takes up. */
export function eraseWords(kind: string, name: string, game: { continued: boolean; running: boolean; free: boolean }): string[] {
  const ask = `Effacer pour toujours «\u00a0${name}\u00a0» ?`;
  if (kind === "named") return [ask, "Cette sauvegarde est retirée de ce navigateur. Les parties en cours ne changent pas."];
  if (kind === "auto") return [ask, "Cette sauvegarde automatique est retirée de ce navigateur. La partie elle-même ne change pas."];
  const which = game.continued
    ? ["C'est la partie en cours, celle que «\u00a0Continuer\u00a0» reprend."]
    : game.free && game.running
    ? ["C'est ta partie «\u00a0Tout débloqué\u00a0» en cours."]
    : [];
  return [ask, ...which, "La partie et ses sauvegardes automatiques sont effacées. Les sauvegardes nommées restent."];
}

export function errorWords(error: unknown): string {
  const e = error as Error;
  // a full storage may come as it is, or said by the store of the saves
  if (e?.name === "QuotaExceededError" || /quota|storage is full|no room/i.test(e?.message ?? "")) return "Le navigateur n'a plus de place : supprimes-en quelques-unes (lien sous la liste).";
  // what IndexedDB says when the browser refuses it (private window, blocked site data)
  if (["SecurityError", "InvalidStateError", "UnknownError", "VersionError"].includes(e?.name) || error instanceof ReferenceError) return NO_STORAGE;
  if (error instanceof ApiError) {
    if (error.status === 409) return "Cette sauvegarde a changé entre-temps\u00a0: recommence.";
    if (error.status === 404) return "Cette sauvegarde n'existe plus.";
    if (error.status === 413) return "Cette partie est trop grosse pour être enregistrée.";
    if (error.status === 422) return "Cette sauvegarde est abîmée ou n'est pas une partie ZeoIso.";
    return `La sauvegarde a été refusée\u00a0: ${error.message}.`;
  }
  if (/cannot be read/.test(e?.message)) return "Ce navigateur a sur cette carte une partie illisible\u00a0: elle n'est pas remplacée.";
  return `Cette sauvegarde n'a pas pu être lue (${e?.message ?? error}).`;
}
