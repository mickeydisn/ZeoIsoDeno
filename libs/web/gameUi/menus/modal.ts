import { h } from "../../dom.ts";
import { type PageEntry, type PageWindow } from "./pageEntries.ts";
import { foundIds } from "../book/livre.ts";
import { TROUVAILLES } from "../book/livreDonnees.ts";
import { gamesList } from "../start/gamesList.ts";
import { autoKey } from "../games/saves.ts";
import { type MenuCtx, type Modal } from "./context.ts";
import { body, head } from "./pieces.ts";
import { cols, note, plural } from "../kit/pieces.ts";

export function installModal(ctx: MenuCtx): void {

  /** While a page window is up, the keyboard stays in it. */
  const behind = (inert: boolean) => [ctx.title, ctx.pause].forEach((layer) => (layer.inert = inert));

  function openPage(entry: Exclude<PageEntry, { go(): void }>): void {
    ctx.modal = "page";
    ctx.listening = null;
    const mine = ++ctx.shownPage;
    const alive = () => ctx.modal === "page" && ctx.shownPage === mine;
    const close = ctx.head(entry.title);
    const win: PageWindow = {
      alive,
      fill(...nodes) {
        if (!alive()) return false;
        ctx.modalBox.replaceChildren(close, body(...nodes));
        return true;
      },
      lock(on) {
        ctx.locked = on;
        close.querySelector<HTMLButtonElement>("[data-close]")!.disabled = on;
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
    ctx.root.querySelector<HTMLElement>(".layer:not([hidden]) button:not(:disabled)")?.focus({ preventScroll: true });
  }

  function gamesBody(): HTMLElement[] {
    return [ctx.head("Mes parties"), body(gamesList({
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
    }))];
  }

  function livreBody(): HTMLElement[] {
    const found = new Set(foundIds(ctx.keep(), ctx.worldId()));
    return [
      ctx.head("Livre de la civilisation"),
      body(
        note(`${plural(found.size, "trouvaille")} sur ${TROUVAILLES.length}. Chaque page se remplit quand tu trouves la chose dans le monde.`),
        cols(3, ...TROUVAILLES.map((t, i) => {
          const on = found.has(t.id);
          return h("article", { class: on ? "ui-well" : "ui-well dim", dataset: { id: t.id } },
            h("b", { class: on ? "gold" : "" }, `${i + 1}. ${on ? t.nom : "???"}`),
            // an unfound card says only "À trouver."
            on ? h("p", {}, h("small", {}, t.lieu)) : null,
            h("p", {}, on ? t.phrase : "À trouver."));
        })),
      ),
    ];
  }
  ctx.closeModal = closeModal;
  ctx.head = (text) => head(text, () => closeModal());
  ctx.openModal = openModal;
  ctx.openPage = openPage;
}
