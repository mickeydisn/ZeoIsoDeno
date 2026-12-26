import { h } from "../../dom.ts";
import { saveIdKey, saveKey } from "../session.ts";
import { freeStore } from "../freePlay.ts";
import { readLook } from "../start/heroLook.ts";
import { whereIWas } from "../start/summary.ts";
import { showProblem } from "../start/errorScreen.ts";
import { type MenuCtx, btn } from "./context.ts";

export function installTitle(ctx: MenuCtx): void {
  /** The page's own buttons of this screen. */
  const own = (where: "title" | "pause", last = false) =>
    (ctx.page.entries ?? []).filter((e) => e.where.includes(where) && !!e.last === last).flatMap((e) => [
      btn(e.label, () => e.go ? e.go() : ctx.openPage(e), "big"),
      ...(e.note ? [h("span", { class: "ng-where ng-note" }, e.note)] : []),
    ]);

  // ---------- loading ----------

  function loadStep(): void {
    const p = ctx.stage.loading();
    const ready = ctx.started && p.done;
    if (ready) document.documentElement.classList.add("jeu-pret");
    if (ctx.view !== "loading") return;
    // the title shows at once: the world is drawn behind it
    if (ctx.started && !ctx.wanted && !ctx.direct) return showTitle();
    const target = ready ? 1 : Math.min(0.92, (ctx.started ? 0.12 : 0.04) + 0.8 * (p.total ? p.ready / p.total : 0));
    const before = ctx.shown;
    ctx.shown = Math.min(1, ctx.shown + Math.max(0.004, (target - ctx.shown) * 0.12));
    // never back: the total grows as new shaders are asked for
    ctx.shown = Math.max(before, Math.min(ctx.shown, target < 1 ? target : 1));
    ctx.loadBar.style.width = `${Math.round(ctx.shown * 100)}%`;
    ctx.loadText.textContent = !ctx.started ? "Lecture des données…" : ready ? "Presque prêt…" : p.total ? `Préparation : ${p.ready} sur ${p.total}` : "Le terrain se dessine…";
    if (ready && ctx.shown >= 0.995) {
      if (ctx.wanted) {
        ctx.wanted = false;
        ctx.play();
      } else {
        ctx.setView("none");
        ctx.enterGame();
      }
    }
  }

  // ---------- title ----------

  /** Puts this land under the game, when it is not the one already there. */
  function onLand(code: string, free = false): void {
    if (ctx.jeu.lands && ctx.jeu.lands.shown() !== code) ctx.jeu.lands.open(code, free);
  }

  /** Is there a free game to go on with? It has its own land. */
  const freeSaved = (): boolean => {
    const id = ctx.jeu.lands ? ctx.worldId().replace(ctx.jeu.lands.shown(), ctx.jeu.lands.freeCurrent()) : ctx.worldId();
    return !!freeStore(ctx.store).getItem(saveKey(id));
  };

  function showTitle(): void {
    // back from a free game, the title shows the game in progress and its land
    if (ctx.jeu.lands && ctx.jeu.lands.shown() !== ctx.jeu.lands.current()) {
      ctx.jeu.setFree(false);
      onLand(ctx.jeu.lands.current());
    }
    const s = ctx.savedGame();
    const minutes = s ? Math.max(1, Math.round(s.time / 60)) : 0;
    const where = s && ctx.jeu.rules ? whereIWas(s, ctx.jeu.rules, readLook(ctx.store, ctx.worldId()).name) : [];
    const short = s ? `${minutes} min de jeu, âge ${s.age}, ${s.citizens.length} habitant${s.citizens.length > 1 ? "s" : ""}.` : "";
    const line = (text: string, cls = "") => h("span", { class: `ng-where ${cls}` }, text);
    const name = line("", "ng-name");
    ctx.titleMeta.replaceChildren(...(s
      ? [h("b", {}, "Partie en cours"), name, ...(where.length ? where : [short]).map((text) => line(text))]
      : [line("Aucune partie en cours.")]));
    if (s) void ctx.page.gameName?.(ctx.worldId()).then((text) => (name.textContent = text ?? "")).catch((e) => console.warn("Game: no name", e));
    if (!s && ctx.store.getItem(saveKey(ctx.worldId()))) showProblem("save", "", document.body, ctx.store);
    ctx.titleMenu.replaceChildren(
      ctx.titleMeta,
      btn("Continuer", () => (ctx.jeu.setFree(false), ctx.jeu.lands && onLand(ctx.jeu.lands.current()), ctx.play()), "big primary"),
      ...(freeSaved() ? [btn("Continuer « Tout débloqué »", () => (ctx.jeu.setFree(true), ctx.jeu.lands && onLand(ctx.jeu.lands.freeCurrent(), true), ctx.play()), "big")] : []),
      btn("Nouvelle partie", () => askKind(!!s), "big"),
      ...(!ctx.page.ownGames && ctx.jeu.lands && ctx.jeu.lands.list().length ? [btn("Mes parties", () => ctx.openModal("games"), "big")] : []),
      ...own("title"),
      btn("Sauvegardes", () => ctx.openModal("saves"), "big"),
      btn("Paramètres", () => ctx.openModal("settings"), "big"),
      btn("Livre de la civilisation", () => ctx.openModal("livre"), "big"),
      ...own("title", true),
    );
    (ctx.titleMenu.querySelector("button") as HTMLButtonElement).disabled = !s && !(ctx.jeu.session && !ctx.jeu.free);
    ctx.setView("title");
  }

  function askKind(exists: boolean): void {
    ctx.titleMenu.replaceChildren(
      btn("Partie normale", () => askNew(exists), "big primary"),
      btn("Tout débloqué (pour tester)", () => beginFree(), "big"),
      btn("Retour", () => showTitle(), "big"),
    );
    ctx.titleMenu.querySelector<HTMLElement>(".primary")?.focus({ preventScroll: true });
  }

  /** A new free game: no story, and only the free save is erased. */
  async function beginFree(): Promise<void> {
    if (ctx.jeu.lands) {
      // a new free game has a new land too; the free game before it goes
      ctx.titleMenu.replaceChildren(h("p", { class: "zm-ask" }, "Je dessine la carte…"));
      const { code } = await ctx.jeu.lands.draw({ type: "?" });
      const old = ctx.worldId().replace(ctx.jeu.lands.shown(), ctx.jeu.lands.freeCurrent());
      ctx.jeu.setFree(true);
      ctx.jeu.forget();
      freeStore(ctx.store).removeItem(saveKey(old));
      freeStore(ctx.store).removeItem(saveIdKey(old));
      ctx.jeu.lands.open(code, true);
    } else {
      ctx.jeu.setFree(true);
      ctx.jeu.forget();
      freeStore(ctx.store).removeItem(saveKey(ctx.worldId()));
      freeStore(ctx.store).removeItem(saveIdKey(ctx.worldId()));
    }
    ctx.play();
  }

  function askNew(exists: boolean): void {
    // with lands, a new game has its own: the game in progress is kept
    if (ctx.jeu.lands || (!exists && (!ctx.jeu.session || ctx.jeu.free))) return ctx.openSetup();
    ctx.titleMenu.replaceChildren(
      h("p", { class: "zm-ask" }, "Effacer la partie en cours et recommencer ?"),
      btn("Oui, recommencer", () => ctx.openSetup(), "big danger"),
      btn("Non, garder ma partie", () => showTitle(), "big primary"),
    );
    ctx.titleMenu.querySelector<HTMLElement>(".primary")?.focus({ preventScroll: true });
  }
  ctx.loadStep = loadStep;
  ctx.own = own;
  ctx.showTitle = showTitle;
}
