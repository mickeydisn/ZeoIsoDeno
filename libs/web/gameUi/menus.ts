/// <reference lib="dom" />
/**
 * Les écrans autour du jeu : le chargement (vraie barre), l'écran titre, l'ouverture de l'histoire, le menu pause,
 * les paramètres, le Livre de la civilisation, et la fenêtre de recherche (researchWindow.ts).
 * La page n'a qu'une chose à faire : `mountMenus(...)` au début, puis `menus.start()` quand le monde est lancé.
 *
 * `?direct` dans l'adresse entre dans la partie sans écran titre (pour les scripts d'essai).
 * Les écrans montrent et demandent : le monde dessiné et le jeu sont donnés par la page (stage.ts), en 3D ou en iso.
 */
import { h } from "../dom.ts";
import { type PageMenus } from "./pageEntries.ts";
import { parse } from "@iso-engine/game/save.ts";
import { type GameHost, type GameStage } from "./stage.ts";
import { foundIds, markFound } from "./livre.ts";
import { TROUVAILLES } from "./livreDonnees.ts";
import { OrdersUi } from "./ordersWindow.ts";
import { ResearchUi } from "./researchWindow.ts";
import { saveKey } from "./session.ts";
import { gameStore, type KeyedStore } from "./packedStore.ts";
import { freeStore } from "./freePlay.ts";
import { autoQuality, AZERTY, type Layout, useKeys, useLayout, loadSettings, type Settings, SETTINGS_KEY } from "./settings.ts";
import { listenToPage } from "./sound.ts";
import { btn, type MenuCtx } from "./menus/context.ts";
import { installShell } from "./menus/shell.ts";
import { installTitle } from "./menus/title.ts";
import { installFlow } from "./menus/flow.ts";
import { installModal } from "./menus/modal.ts";
import { installSaves } from "./menus/savesWindow.ts";
import { installSettings } from "./menus/settingsWindow.ts";

export interface Menus {
  /** À appeler quand le monde est lancé (la page a fini de tout lire). */
  start(): void;
  /** Le Livre de la civilisation : `trouver(id)` allume la page de cette trouvaille. */
  livre: { trouver(id: string): boolean; trouvees(): string[] };
  settings(): Settings;
  /** Goes into the game as "Continuer" does, the loading bar first when the world is not drawn yet. */
  play(): void;
  /** A short message over the screen. */
  say(text: string, ms?: number): void;
}

export function mountMenus(stage: GameStage, jeu: GameHost, host: HTMLElement, enterGame: () => void, store: KeyedStore = gameStore(), page: PageMenus = {}): Menus {
  const ctx = { stage, jeu, enterGame, store, page } as MenuCtx;
  const query = new URLSearchParams(location.search);
  ctx.direct = query.has("direct");
  ctx.leaving = false;
  ctx.fromGame = false;
  ctx.shown = 0;
  /** The player asked to play before the world was drawn: the bar shows until it is. */
  ctx.wanted = false;
  ctx.listening = null;
  ctx.refused = "";

  /** Locked: a page window is doing something that cannot be left. */
  ctx.locked = false;
  /** Which page window is shown: an answer that comes late is not put in another one. */
  ctx.shownPage = 0;
  ctx.settings = loadSettings(store).settings;
  // premier lancement : la qualité suit la carte graphique
  if (store.getItem(SETTINGS_KEY) === null) ctx.settings.quality = autoQuality(stage.gpuName());
  useKeys(ctx.settings.keys);
  ctx.layout = AZERTY;
  (navigator as unknown as { keyboard?: { getLayoutMap(): Promise<Layout | undefined> } }).keyboard?.getLayoutMap().then((m) => {
    if (!m) return;
    ctx.layout = m;
    useLayout(m);
    if (ctx.modal === "settings") ctx.drawKeys();
  }).catch(() => {});

  ctx.root = h("div", { class: "zm-root" });
  host.append(ctx.root);
  ctx.view = "none";
  ctx.modal = null;
  ctx.started = false;

  ctx.research = new ResearchUi(ctx.root, {
    rules: () => jeu.rules,
    state: () => jeu.session?.state ?? null,
    act: (a) => {
      const no = (jeu.session?.dispatch(a) ?? []).find((e) => e.type === "refused");
      return no?.type === "refused" ? no.text : "";
    },
    build: (id) => jeu.build?.(id),
  });

  ctx.orders = new OrdersUi(ctx.root, {
    rules: () => jeu.rules,
    state: () => jeu.session?.state ?? null,
    act: (a) => {
      const no = (jeu.session?.dispatch(a) ?? []).find((e) => e.type === "refused");
      return no?.type === "refused" ? no.text : "";
    },
  });

  ctx.worldId = () => jeu.worldId();
  /** Where the game shown is kept: the free mode has its own saves. */
  ctx.keep = () => (jeu.free ? freeStore(store) : store);
  ctx.savedGame = () => {
    const text = store.getItem(saveKey(ctx.worldId()));
    return text ? parse(text).state : null;
  };
  installShell(ctx);
  ctx.commit();
  listenToPage();

  // ---------- the layers ----------

  ctx.loadBar = h("i", { style: { width: "0%" } });
  ctx.loadText = h("p", {}, "Lecture des données…");
  ctx.loading = h("div", { class: "zm-layer zm-loading", hidden: true },
    h("div", { class: "zm-brand" }, h("h1", {}, "ZeoIso"), h("span", { class: "zm-rope" })),
    h("div", { class: "zm-load-card" }, h("p", { class: "zm-load-t" }, "Le monde se prépare…"), h("span", { class: "zm-bar big" }, ctx.loadBar), ctx.loadText));

  ctx.titleMeta = h("span", { class: "zm-meta" });
  ctx.titleMenu = h("nav", { class: "zm-menu" });
  ctx.title = h("div", { class: "zm-layer zm-title", hidden: true },
    h("div", { class: "zm-brand" }, h("h1", {}, "ZeoIso"), h("span", { class: "zm-rope" }), h("p", {}, "Un village à bâtir, au bout du monde.")), ctx.titleMenu);

  ctx.storyText = h("div", { class: "zm-story-t" });
  ctx.story = h("div", { class: "zm-layer zm-story", hidden: true, tabIndex: 0 },
    ctx.storyText, h("p", { class: "zm-story-h" }, "Clique ou appuie sur une touche"), btn("Jouer", () => ctx.endStory(), "primary big zm-skip"));

  ctx.pauseMenu = h("nav", { class: "zm-menu" });
  ctx.pause = h("div", { class: "zm-layer zm-pause zm-dim", hidden: true },
    h("section", { class: "zm-panel zm-small" }, h("h2", {}, "Pause"), h("span", { class: "zm-rope" }), ctx.pauseMenu, h("p", { class: "zm-dimtext" }, "Le temps du jeu est arrêté.")));

  ctx.modalBox = h("section", { class: "zm-panel zm-wide", attrs: { role: "dialog" } });
  ctx.modalLayer = h("div", { class: "zm-layer zm-modal-layer zm-dim", hidden: true }, ctx.modalBox);
  ctx.toast = h("div", { class: "zm-toast", hidden: true });
  ctx.root.append(ctx.loading, ctx.title, ctx.story, ctx.pause, ctx.modalLayer, ctx.toast);
  installTitle(ctx);
  installFlow(ctx);
  installModal(ctx);
  installSaves(ctx);
  installSettings(ctx);

  // le jeu seul : la barre de chargement couvre le monde jusqu'au titre
  ctx.shown = 0;
  ctx.setView("loading");
  document.documentElement.classList.add("jeu-menus");
  return {
    start() {
      ctx.started = true;
      // la page a lu ses fichiers (le rendu, les modèles) : les paramètres du joueur passent après
      ctx.commit();
    },
    livre: {
      trouver(id) {
        const fresh = markFound(ctx.keep(), ctx.worldId(), id);
        const t = TROUVAILLES.find((x) => x.id === id);
        if (fresh && t) ctx.say(`Livre de la civilisation : ${t.nom}`);
        if (fresh && ctx.modal === "livre") ctx.openModal("livre");
        return fresh;
      },
      trouvees: () => foundIds(ctx.keep(), ctx.worldId()),
    },
    settings: () => ctx.settings,
    play: ctx.play,
    say: ctx.say,
  };
}
