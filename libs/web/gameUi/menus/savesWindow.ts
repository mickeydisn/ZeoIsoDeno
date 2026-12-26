import { h } from "../../dom.ts";
import { serialize } from "@iso-engine/game/save.ts";
import { type GameState } from "@iso-engine/game/types.ts";
import { saveIdKey, saveKey } from "../session.ts";
import { AUTO_SLOTS, autoKey, checkSave, FILE_MAX, fileName, listAuto } from "../saves.ts";
import { type MenuCtx, btn } from "./context.ts";

export function installSaves(ctx: MenuCtx): void {
  // ---------- saves: the 3 autosaves, export and import ----------

  /** The text of the game in progress (in memory, else the main save). */
  const currentSave = () => (ctx.jeu.session ? serialize(ctx.jeu.session.state) : ctx.keep().getItem(saveKey(ctx.worldId())));

  function describe(s: GameState): string {
    const n = s.citizens.length;
    return `${Math.max(1, Math.round(s.time / 60))} min de jeu, âge ${s.age}, ${n} habitant${n > 1 ? "s" : ""}`;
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
    ctx.modalBox.replaceChildren(
      ctx.head("Sauvegardes"),
      ...(state
        ? [
          h("p", { class: "zm-ask" }, `Charger ${what} (${describe(state)}) ?`),
          h("p", { class: "zm-dimtext" }, currentSave() ? "La partie en cours sera remplacée. Exporte-la avant si tu veux la garder." : ""),
          h("nav", { class: "zm-menu" }, btn("Oui, charger", () => load(text, what.startsWith("le fichier")), "big danger"), btn("Non", back, "big primary")),
        ]
        : [h("p", { class: "zm-ask zm-save-error" }, error), h("nav", { class: "zm-menu" }, btn("Retour", back, "big primary"))]),
    );
    ctx.modalBox.querySelector<HTMLElement>(".primary")?.focus({ preventScroll: true });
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
    const file = h("input", { type: "file", accept: ".json,application/json", hidden: true, class: "zm-save-file" });
    file.addEventListener("change", () => file.files?.[0] && void importFile(file.files[0]));
    const when = (date: number) => new Date(date).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
    return [
      ctx.head("Sauvegardes"),
      h("p", { class: "zm-dimtext" }, `Une sauvegarde automatique toutes les 2 minutes de jeu, ${AUTO_SLOTS} emplacements tournants.`),
      h("nav", { class: "zm-menu" },
        ...autos.map((a, i) => btn(`Charger l'automatique ${a.slot}${i ? "" : " (la plus récente)"}, ${when(a.date)} : ${describe(a.state)}`, () => askLoad(ctx.keep().getItem(autoKey(ctx.worldId(), a.slot)) ?? "", "cette sauvegarde"), "big zm-auto")),
        ...(autos.length ? [] : [h("p", {}, "Pas encore de sauvegarde automatique.")]),
        btn("Exporter la partie en fichier", () => exportGame(), "big"),
        btn("Importer un fichier", () => file.click(), "big"),
        file,
      ),
    ];
  }
  ctx.askLoad = askLoad;
  ctx.describe = describe;
  ctx.savesBody = savesBody;
}
