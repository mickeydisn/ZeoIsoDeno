import { h } from "../../dom.ts";
import { saveIdKey, saveKey } from "../games/session.ts";
import { freeStore } from "../games/freePlay.ts";
import { readLook } from "../start/heroLook.ts";
import { whereIWas } from "../start/summary.ts";
import { showProblem } from "../start/errorScreen.ts";
import { type MenuCtx } from "./context.ts";
import { question, wide } from "./pieces.ts";
import { note, plural, title } from "../kit/pieces.ts";

export function installTitle(ctx: MenuCtx): void {
  /** The page's own buttons of this screen. */
  const own = (where: "title" | "pause", last = false) =>
    (ctx.page.entries ?? []).filter((e) => e.where.includes(where) && !!e.last === last).flatMap((e) => [
      wide(e.label, () => e.go ? e.go() : ctx.openPage(e)),
      ...(e.note ? [h("small", {}, e.note)] : []),
    ]);

  // ---------- loading ----------

  function loadStep(): void {
    const p = ctx.stage.loading();
    const ready = ctx.started && p.done;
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
    const short = s ? `${minutes} min de jeu, âge ${s.age}, ${plural(s.citizens.length, "habitant")}.` : "";
    const name = h("p", { class: "gold" });
    ctx.titleMeta.replaceChildren(...(s
      ? [title("Partie en cours"), name, ...(where.length ? where : [short]).map((text) => note(text))]
      : [note("Aucune partie en cours.")]));
    if (s) void ctx.page.gameName?.(ctx.worldId()).then((text) => (name.textContent = text ?? "")).catch((e) => console.warn("Game: no name", e));
    if (!s && ctx.store.getItem(saveKey(ctx.worldId()))) showProblem("save", "", document.body, ctx.store);
    ctx.titleMenu.replaceChildren(
      ctx.titleMeta,
      wide("Continuer", () => (ctx.jeu.setFree(false), ctx.jeu.lands && onLand(ctx.jeu.lands.current()), ctx.play()), "go"),
      ...(freeSaved() ? [wide("Continuer « Tout débloqué »", () => ctx.withRules(() => (ctx.jeu.setFree(true), ctx.jeu.lands && onLand(ctx.jeu.lands.freeCurrent(), true), ctx.play())))] : []),
      wide("Nouvelle partie", () => askKind(!!s)),
      ...(!ctx.page.ownGames && ctx.jeu.lands && ctx.jeu.lands.list().length ? [wide("Mes parties", () => ctx.openModal("games"))] : []),
      ...own("title"),
      wide("Sauvegardes", () => ctx.openModal("saves")),
      wide("Paramètres", () => ctx.openModal("settings")),
      wide("Livre de la civilisation", () => ctx.openModal("livre")),
      ...own("title", true),
    );
    (ctx.titleMenu.querySelector("button") as HTMLButtonElement).disabled = !s && !(ctx.jeu.session && !ctx.jeu.free);
    ctx.setView("title");
  }

  const focusSafe = () => ctx.titleMenu.querySelector<HTMLElement>(".go")?.focus({ preventScroll: true });

  function askKind(exists: boolean): void {
    ctx.titleMenu.replaceChildren(
      wide("Partie normale", () => askNew(exists), "go"),
      wide("Tout débloqué (pour tester)", () => beginFree()),
      wide("Retour", () => showTitle()),
    );
    focusSafe();
  }

  /** A new free game: no story, and only the free save is erased. */
  async function beginFree(): Promise<void> {
    if (ctx.jeu.lands) {
      // a new free game has a new land too; the free game before it goes
      ctx.titleMenu.replaceChildren(title("Je dessine la carte…"));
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
    ctx.titleMenu.replaceChildren(...question("Effacer la partie en cours et recommencer ?", [],
      wide("Oui, recommencer", () => ctx.openSetup(), "no"), wide("Non, garder ma partie", () => showTitle(), "go")));
    focusSafe();
  }
  ctx.loadStep = loadStep;
  ctx.own = own;
  ctx.showTitle = showTitle;
}
