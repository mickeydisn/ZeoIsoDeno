/// <reference lib="dom" />
/**
 * Les écrans autour du jeu : le chargement (vraie barre), l'écran titre, l'ouverture de l'histoire, le menu pause,
 * les paramètres, le Livre de la civilisation, et la fenêtre de recherche (researchWindow.ts).
 * La page n'a qu'une chose à faire : `mountMenus(...)` au début, puis `menus.start()` quand le monde est lancé.
 *
 * `?direct` dans l'adresse entre dans la partie sans écran titre (pour les scripts d'essai).
 * Les écrans montrent et demandent : le monde dessiné et le jeu sont donnés par la page (stage.ts), en 3D ou en iso.
 */
import { h } from "../../dom.ts";
import { type PageMenus } from "./pageEntries.ts";
import { parse } from "@iso-engine/game/saves/save.ts";
import { type GameHost, type GameStage } from "./stage.ts";
import { foundIds, markFound } from "../book/livre.ts";
import { TROUVAILLES } from "../book/livreDonnees.ts";
import { OrdersUi } from "../windows/ordersWindow.ts";
import { ResearchUi } from "../research/window/researchWindow.ts";
import { saveKey } from "../games/session.ts";
import { gameStore, type KeyedStore } from "../games/packedStore.ts";
import { freeStore } from "../games/freePlay.ts";
import { autoQuality, AZERTY, type Layout, useKeys, useLayout, loadSettings, type Settings, SETTINGS_KEY } from "../games/settings.ts";
import { listenToPage } from "../sound/sound.ts";
import { type MenuCtx } from "./context.ts";
import { head, sheet, wide } from "./pieces.ts";
import { bar, button, note, stack, title } from "../kit/pieces.ts";
import { pixelText } from "../kit/pixelText.ts";
import { installShell } from "./shell.ts";
import { installTitle } from "./title.ts";
import { installFlow } from "./flow.ts";
import { installModal } from "./modal.ts";
import { installSaves } from "./savesWindow.ts";
import { installSettings } from "./settingsWindow.ts";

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

  ctx.root = h("div", { class: "ui menus" });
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

  const loadBar = bar(0, "Chargement", "gold");
  ctx.loadBar = loadBar.firstElementChild as HTMLElement;
  ctx.loadText = h("p", { class: "dim" }, "Lecture des données…");
  const brand = (...under: Node[]) => h("div", { class: "brand" }, pixelText("ZeoIso", 8), ...under);
  ctx.loading = h("div", { class: "layer full", hidden: true },
    brand(), h("div", { class: "load ui-box" }, title("Le monde se prépare…"), loadBar, ctx.loadText));

  ctx.titleMeta = h("div", { class: "ui-well" });
  ctx.titleMenu = h("nav", { class: "body ui-scroll list" });
  ctx.title = h("div", { class: "layer shade", hidden: true }, brand(h("p", {}, "Un village à bâtir, au bout du monde.")), sheet("", ctx.titleMenu));

  ctx.storyText = stack();
  ctx.story = h("div", { class: "layer veil story", hidden: true, tabIndex: 0 },
    ctx.storyText, note("Clique ou appuie sur une touche"), button({ text: "Jouer", kind: "go", data: { do: "skip" }, press: () => ctx.endStory() }));

  ctx.pauseMenu = h("nav", { class: "body ui-scroll list" });
  ctx.pause = h("div", { class: "layer veil", hidden: true }, sheet("", head("Pause"), ctx.pauseMenu, h("footer", { class: "ui-foot" }, note("Le temps du jeu est arrêté."))));

  ctx.modalBox = h("section", { class: "sheet wide tall ui-box", attrs: { role: "dialog" } });
  ctx.modalLayer = h("div", { class: "layer veil over", hidden: true }, ctx.modalBox);
  ctx.toast = h("div", { class: "toast ui-box", hidden: true });
  ctx.root.append(ctx.loading, ctx.title, ctx.story, ctx.pause, ctx.modalLayer, ctx.toast);
  installTitle(ctx);
  installFlow(ctx);
  installModal(ctx);
  installSaves(ctx);
  installSettings(ctx);

  // le jeu seul : la barre de chargement couvre le monde jusqu'au titre
  ctx.shown = 0;
  ctx.setView("loading");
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
