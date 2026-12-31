import { h } from "../../dom.ts";
import { serialize } from "@iso-engine/game/saves/save.ts";
import { type GameState } from "@iso-engine/game/types.ts";
import { saveIdKey, saveKey } from "../games/session.ts";
import { AUTO_SLOTS, autoKey, checkSave, FILE_MAX, fileName, listAuto } from "../games/saves.ts";
import { type MenuCtx } from "./context.ts";
import { body, question, wide } from "./pieces.ts";
import { bareInput, button, note, plural, row, say } from "../kit/pieces.ts";

export function installSaves(ctx: MenuCtx): void {
  // ---------- saves: the 3 autosaves, export and import ----------

  /** The text of the game in progress (in memory, else the main save). */
  const currentSave = () => (ctx.jeu.session ? serialize(ctx.jeu.session.state) : ctx.keep().getItem(saveKey(ctx.worldId())));

  function describe(s: GameState): string {
    return `${Math.max(1, Math.round(s.time / 60))} min de jeu, âge ${s.age}, ${plural(s.citizens.length, "habitant")}`;
  }

  function exportGame(): void {
    const text = currentSave();
    if (!text) return ctx.say("Aucune partie à exporter.");
    const a = h("a", { href: URL.createObjectURL(new Blob([text], { type: "application/json" })), download: fileName(ctx.worldId()) });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    ctx.say("Partie exportée dans les téléchargements.");
  }

  /** Nothing of the game in progress changes until the text is checked and the player says yes. */
  function askLoad(text: string, what: string, back = () => ctx.openModal("saves")): void {
    const { state, error } = checkSave(text, ctx.worldId());
    ctx.modalBox.replaceChildren(ctx.head("Sauvegardes"), body(...(state
      ? question(`Charger ${what} (${describe(state)}) ?`, [currentSave() ? "La partie en cours sera remplacée. Exporte-la avant si tu veux la garder." : ""],
        wide("Oui, charger", () => load(text, what.startsWith("le fichier")), "no"), wide("Non", back, "go"))
      : [h("p", { class: "bad", dataset: { part: "error" } }, error), row(wide("Retour", back, "go"))])));
    ctx.modalBox.querySelector<HTMLElement>(".go")?.focus({ preventScroll: true });
  }

  /** `other`: a file, which may be another game than the one that had a name. */
  function load(text: string, other = false): void {
    const apply = () => {
      ctx.jeu.forget(); // saves the old game one last time, then drops it
      try {
        ctx.keep().setItem(saveKey(ctx.worldId()), text);
        if (other) ctx.keep().removeItem(saveIdKey(ctx.worldId()));
      } catch (e) {
        console.warn("Game: load failed", e);
        ctx.showTitle();
        return ctx.say("Le navigateur n'a plus de place : la partie n'a pas été chargée.");
      }
      ctx.showTitle();
      ctx.play();
      ctx.say("Partie chargée.");
    };
    ctx.closeModal();
    if (ctx.view !== "pause") return apply();
    ctx.backToTitle(apply);
  }

  async function importFile(file: File): Promise<void> {
    // too big: not even read
    const text = file.size > FILE_MAX ? " ".repeat(FILE_MAX + 1) : await file.text().catch(() => "");
    if (ctx.modal === "saves") askLoad(text, `le fichier « ${file.name} »`);
  }

  function savesBody(): HTMLElement[] {
    const autos = listAuto(ctx.keep(), ctx.worldId());
    const file = bareInput({ type: "file", accept: ".json,application/json", hidden: true, dataset: { do: "file" } });
    file.addEventListener("change", () => file.files?.[0] && void importFile(file.files[0]));
    const when = (date: number) => new Date(date).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
    return [
      ctx.head("Sauvegardes"),
      body(
        note(`Une sauvegarde automatique toutes les 2 minutes de jeu, ${AUTO_SLOTS} emplacements tournants.`),
        ...autos.map((a, i) => say(`Automatique ${a.slot}${i ? "" : " (la plus récente)"}`, `${when(a.date)} · ${describe(a.state)}`, {
          actions: [button({ text: "Charger", data: { do: "auto" }, press: () => askLoad(ctx.keep().getItem(autoKey(ctx.worldId(), a.slot)) ?? "", "cette sauvegarde") })],
        })),
        autos.length ? null : note("Pas encore de sauvegarde automatique."),
        row(wide("Exporter la partie en fichier", () => exportGame()), wide("Importer un fichier", () => file.click())),
        file,
      ),
    ];
  }
  ctx.askLoad = askLoad;
  ctx.describe = describe;
  ctx.savesBody = savesBody;
}
