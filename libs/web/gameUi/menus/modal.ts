import { h } from "../../dom.ts";
import { type PageEntry, type PageWindow } from "../pageEntries.ts";
import { foundIds } from "../livre.ts";
import { TROUVAILLES } from "../livreDonnees.ts";
import { gamesList } from "../start/gamesList.ts";
import { autoKey } from "../saves.ts";
import { type MenuCtx, btn, type Modal } from "./context.ts";

export function installModal(ctx: MenuCtx): void {

  /** While a page window is up, the keyboard stays in it. */
  const behind = (inert: boolean) => [ctx.title, ctx.pause].forEach((layer) => (layer.inert = inert));

  function openPage(entry: Exclude<PageEntry, { go(): void }>): void {
    ctx.modal = "page";
    ctx.listening = null;
    const mine = ++ctx.shownPage;
    const alive = () => ctx.modal === "page" && ctx.shownPage === mine;
    const close = head(entry.title);
    const win: PageWindow = {
      alive,
      fill(...body) {
        if (!alive()) return false;
        ctx.modalBox.replaceChildren(close, ...body.filter((n): n is Node => !!n));
        return true;
      },
      lock(on) {
        ctx.locked = on;
        close.querySelector("button")!.disabled = on;
      },
      openSaves: () => (behind(false), openModal("saves")),
      playGame: ctx.playGame,
      async erase(running, run) {
        const fromPause = ctx.view === "pause";
        // put away first: nothing (autosave, page hidden, leaving the pause) writes it back
        if (running) ctx.jeu.forget();
        await run();
        if (ctx.view === "title") ctx.showTitle();
        if (!running || !fromPause) return true;
        // no way back into an erased game
        closeModal();
        ctx.backToTitle();
        return false;
      },
      loadAuto(slot, back) {
        ctx.askLoad(ctx.keep().getItem(autoKey(ctx.worldId(), slot)) ?? "", "cette sauvegarde", () => {
          openPage(entry);
          back();
        });
      },
    };
    behind(true);
    ctx.modalBox.replaceChildren(close);
    ctx.modalLayer.hidden = false;
    close.querySelector<HTMLElement>("button")!.focus({ preventScroll: true });
    entry.open(win);
  }

  function openModal(m: Exclude<Modal, null>): void {
    ctx.modal = m;
    ctx.listening = null;
    ctx.modalBox.replaceChildren(...(m === "settings" ? ctx.settingsBody() : m === "saves" ? ctx.savesBody() : m === "games" ? gamesBody() : livreBody()));
    ctx.modalLayer.hidden = false;
    ctx.modalBox.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
  }

  function closeModal(): void {
    if (ctx.locked) return;
    behind(false);
    ctx.modal = null;
    ctx.listening = null;
    ctx.modalLayer.hidden = true;
    if (ctx.fromGame) return (ctx.fromGame = false), ctx.resume();
    ctx.root.querySelector<HTMLElement>(".zm-layer:not([hidden]) button:not(:disabled)")?.focus({ preventScroll: true });
  }

  const head = (text: string) => h("header", { class: "zm-head" }, h("h2", {}, text), btn("Fermer", () => closeModal(), "small"));


  function gamesBody(): HTMLElement[] {
    return [head("Mes parties"), gamesList({
      lands: ctx.jeu.lands!,
      describe: ctx.describe,
      play(code) {
        closeModal();
        ctx.jeu.setFree(false);
        ctx.jeu.lands!.open(code);
        ctx.showTitle();
        ctx.play();
      },
      again: () => openModal("games"),
    })];
  }

  function livreBody(): HTMLElement[] {
    const found = new Set(foundIds(ctx.keep(), ctx.worldId()));
    return [
      head("Livre de la civilisation"),
      h("p", { class: "zs-note pad" }, `${found.size} trouvaille${found.size > 1 ? "s" : ""} sur ${TROUVAILLES.length}. Chaque page se remplit quand tu trouves la chose dans le monde.`),
      h("div", { class: "zl-grid" }, ...TROUVAILLES.map((t, i) => {
        const on = found.has(t.id);
        return h("article", { class: `zl-page${on ? " on" : ""}`, dataset: { id: t.id } },
          h("span", { class: "zl-n" }, String(i + 1)),
          h("b", {}, on ? t.nom : "???"),
          h("span", { class: "zl-place" }, on ? t.lieu : "Page vide"),
          h("p", {}, on ? t.phrase : "À trouver."));
      })),
    ];
  }
  ctx.closeModal = closeModal;
  ctx.head = head;
  ctx.openModal = openModal;
  ctx.openPage = openPage;
}
