/// <reference lib="dom" />
/**
 * Les écrans autour du jeu : le chargement (vraie barre), l'écran titre, l'ouverture de l'histoire, le menu pause,
 * les paramètres, le Livre de la civilisation, et la fenêtre de recherche (researchWindow.ts).
 * La page n'a qu'une chose à faire : `mountMenus(...)` au début, puis `menus.start()` quand le monde est lancé.
 *
 * `?direct` dans l'adresse entre dans la partie sans écran titre (pour les scripts d'essai).
 * Les écrans montrent et demandent : le monde dessiné et le jeu sont donnés par la page (stage.ts), en 3D ou en iso.
 */
import { FPS_LIMITS } from "@iso-engine/core/pace.ts";
import { h } from "../dom.ts";
import type { PageEntry, PageMenus, PageWindow } from "./pageEntries.ts";
import { parse, serialize } from "@iso-engine/game/save.ts";
import type { GameHost, GameStage } from "./stage.ts";
import type { GameState } from "@iso-engine/game/types.ts";
import { foundIds, markFound } from "./livre.ts";
import { TROUVAILLES } from "./livreDonnees.ts";
import { OrdersUi } from "./ordersWindow.ts";
import { ResearchUi } from "./researchWindow.ts";
import { saveIdKey, saveKey } from "./session.ts";
import { gameStore, type KeyedStore } from "./packedStore.ts";
import { freeStore } from "./freePlay.ts";
import { newGameScreen } from "./start/newGameScreen.ts";
import { landPicker } from "./start/landPicker.ts";
import { gamesList } from "./start/gamesList.ts";
import { readLook, writeLook } from "./start/heroLook.ts";
import { whereIWas } from "./start/summary.ts";
import { showProblem } from "./start/errorScreen.ts";
import { AUTO_SLOTS, autoKey, checkSave, FILE_MAX, fileName, listAuto } from "./saves.ts";
import { detailMode, ACTIONS, autoQuality, FIXED_KEYS, defaultSettings, describeQuality, keyLabel, actionOf, AZERTY, capture, type Layout, KEY_GROUPS, useKeys, useLayout, keyWarnings, LIMITS, loadSettings, QUALITIES, type Quality,
  saveSettings, type Settings, WOOD_STYLES, SETTINGS_KEY, type VolumeKey, volumesOf } from "./settings.ts";
import { listenToPage, sound } from "./sound.ts";

/** Les cinq phrases d'ouverture si le fichier de règles n'a pas `story_1`... (l'histoire est dans age1_prehistoire.json). */
const STORY_FALLBACK = [
  "Le voyage devait durer longtemps. Il a duré plus.",
  "La capsule a choisi un endroit. Elle n'a pas choisi la douceur.",
  "Tu es vivant. La capsule, moins.",
  "De la fumée, plus bas dans la vallée. Un feu. Des gens.",
  "Ils te regardent venir. Aucun n'a l'air surpris.",
];

type View = "loading" | "title" | "story" | "pause" | "none";
type Modal = "settings" | "livre" | "saves" | "games" | "page" | null;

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
  const query = new URLSearchParams(location.search);
  const direct = query.has("direct");

  let settings = loadSettings(store).settings;
  // premier lancement : la qualité suit la carte graphique
  if (store.getItem(SETTINGS_KEY) === null) settings.quality = autoQuality(stage.gpuName());
  useKeys(settings.keys);
  let layout: Layout = AZERTY;
  (navigator as unknown as { keyboard?: { getLayoutMap(): Promise<Layout | undefined> } }).keyboard?.getLayoutMap().then((m) => {
    if (!m) return;
    layout = m;
    useLayout(m);
    if (modal === "settings") drawKeys();
  }).catch(() => {});

  const root = h("div", { class: "zm-root" });
  host.append(root);
  let view: View = "none";
  let modal: Modal = null;
  let started = false;

  const research = new ResearchUi(root, {
    rules: () => jeu.rules,
    state: () => jeu.session?.state ?? null,
    start: (id) => {
      const events = jeu.session?.dispatch({ type: "research", unlock: id }) ?? [];
      const no = events.find((e) => e.type === "refused");
      return no?.type === "refused" ? no.text : "";
    },
    build: (id) => jeu.build?.(id),
  });

  const orders = new OrdersUi(root, {
    rules: () => jeu.rules,
    state: () => jeu.session?.state ?? null,
    act: (a) => {
      const no = (jeu.session?.dispatch(a) ?? []).find((e) => e.type === "refused");
      return no?.type === "refused" ? no.text : "";
    },
  });

  const btn = (label: string, on: () => void, cls = "") => h("button", { type: "button", class: `zm-btn ${cls}`, onclick: on }, label);
  const worldId = () => jeu.worldId();
  /** Where the game shown is kept: the free mode has its own saves. */
  const keep = () => (jeu.free ? freeStore(store) : store);
  const savedGame = () => {
    const text = store.getItem(saveKey(worldId()));
    return text ? parse(text).state : null;
  };

  // ---------- apply and keep ----------

  function commit(): void {
    saveSettings(store, settings);
    sound.setVolumes(volumesOf(settings), settings.muted);
    stage.apply(settings);
    useKeys(settings.keys);
    document.documentElement.classList.toggle("calm", settings.calm);
    document.documentElement.classList.toggle("shapes", settings.shapes);
    research.setScale(settings.textScale);
  }
  commit();
  listenToPage();

  // ---------- the layers ----------

  const loadBar = h("i", { style: { width: "0%" } });
  const loadText = h("p", {}, "Lecture des données…");
  const loading = h("div", { class: "zm-layer zm-loading", hidden: true },
    h("div", { class: "zm-brand" }, h("h1", {}, "ZeoIso"), h("span", { class: "zm-rope" })),
    h("div", { class: "zm-load-card" }, h("p", { class: "zm-load-t" }, "Le monde se prépare…"), h("span", { class: "zm-bar big" }, loadBar), loadText));

  const titleMeta = h("span", { class: "zm-meta" });
  const titleMenu = h("nav", { class: "zm-menu" });
  const title = h("div", { class: "zm-layer zm-title", hidden: true },
    h("div", { class: "zm-brand" }, h("h1", {}, "ZeoIso"), h("span", { class: "zm-rope" }), h("p", {}, "Un village à bâtir, au bout du monde.")), titleMenu);

  const storyText = h("div", { class: "zm-story-t" });
  const story = h("div", { class: "zm-layer zm-story", hidden: true, tabIndex: 0 },
    storyText, h("p", { class: "zm-story-h" }, "Clique ou appuie sur une touche"), btn("Jouer", () => endStory(), "primary big zm-skip"));

  const pauseMenu = h("nav", { class: "zm-menu" });
  const pause = h("div", { class: "zm-layer zm-pause zm-dim", hidden: true },
    h("section", { class: "zm-panel zm-small" }, h("h2", {}, "Pause"), h("span", { class: "zm-rope" }), pauseMenu, h("p", { class: "zm-dimtext" }, "Le temps du jeu est arrêté.")));

  const modalBox = h("section", { class: "zm-panel zm-wide", attrs: { role: "dialog" } });
  const modalLayer = h("div", { class: "zm-layer zm-modal-layer zm-dim", hidden: true }, modalBox);
  const toast = h("div", { class: "zm-toast", hidden: true });
  root.append(loading, title, story, pause, modalLayer, toast);

  function setView(v: View): void {
    view = v;
    loading.hidden = v !== "loading";
    title.hidden = v !== "title";
    story.hidden = v !== "story";
    pause.hidden = v !== "pause";
    root.dataset.view = v;
    if (v === "title") stage.spin = true;
    const first = root.querySelector<HTMLElement>(`.zm-layer:not([hidden]):not(.zm-modal-layer) button:not(:disabled)`);
    if (v === "pause" || v === "title") first?.focus({ preventScroll: true });
    if (v === "story") story.focus({ preventScroll: true });
  }

  /** Une fenêtre (ou un menu) cache le jeu : les touches du jeu ne passent plus. */
  let leaving = false;
  globalThis.addEventListener("zeoiso-research", (e) => view === "none" && !modal && research.open((e as CustomEvent<string | undefined>).detail || undefined));
  globalThis.addEventListener("zeoiso-research-close", () => research.isOpen && research.close());
  globalThis.addEventListener("zeoiso-orders", () => view === "none" && !modal && orders.toggle());
  globalThis.addEventListener("zeoiso-pause", () => view === "none" && !modal && stage.mode === "player" && openPause());
  /** The settings asked for from the game: paused meanwhile, and back to it when closed. */
  let fromGame = false;
  globalThis.addEventListener("zeoiso-settings", () => {
    if (view !== "none" || modal || stage.mode !== "player") return;
    openPause();
    openModal("settings");
    fromGame = true;
  });
  const blocking = () => leaving || view !== "none" || modal !== null || research.isOpen || orders.isOpen;

  /** The page's own buttons of this screen. */
  const own = (where: "title" | "pause", last = false) =>
    (page.entries ?? []).filter((e) => e.where.includes(where) && !!e.last === last).flatMap((e) => [
      btn(e.label, () => e.go ? e.go() : openPage(e), "big"),
      ...(e.note ? [h("span", { class: "ng-where ng-note" }, e.note)] : []),
    ]);

  // ---------- loading ----------

  let shown = 0;
  /** The player asked to play before the world was drawn: the bar shows until it is. */
  let wanted = false;
  function loadStep(): void {
    const p = stage.loading();
    const ready = started && p.done;
    if (ready) document.documentElement.classList.add("jeu-pret");
    if (view !== "loading") return;
    // the title shows at once: the world is drawn behind it
    if (started && !wanted && !direct) return showTitle();
    const target = ready ? 1 : Math.min(0.92, (started ? 0.12 : 0.04) + 0.8 * (p.total ? p.ready / p.total : 0));
    const before = shown;
    shown = Math.min(1, shown + Math.max(0.004, (target - shown) * 0.12));
    // never back: the total grows as new shaders are asked for
    shown = Math.max(before, Math.min(shown, target < 1 ? target : 1));
    loadBar.style.width = `${Math.round(shown * 100)}%`;
    loadText.textContent = !started ? "Lecture des données…" : ready ? "Presque prêt…" : p.total ? `Préparation : ${p.ready} sur ${p.total}` : "Le terrain se dessine…";
    if (ready && shown >= 0.995) {
      if (wanted) {
        wanted = false;
        play();
      } else {
        setView("none");
        enterGame();
      }
    }
  }

  // ---------- title ----------

  /** Puts this land under the game, when it is not the one already there. */
  function onLand(code: string, free = false): void {
    if (jeu.lands && jeu.lands.shown() !== code) jeu.lands.open(code, free);
  }

  /** Is there a free game to go on with? It has its own land. */
  const freeSaved = (): boolean => {
    const id = jeu.lands ? worldId().replace(jeu.lands.shown(), jeu.lands.freeCurrent()) : worldId();
    return !!freeStore(store).getItem(saveKey(id));
  };

  function showTitle(): void {
    // back from a free game, the title shows the game in progress and its land
    if (jeu.lands && jeu.lands.shown() !== jeu.lands.current()) {
      jeu.setFree(false);
      onLand(jeu.lands.current());
    }
    const s = savedGame();
    const minutes = s ? Math.max(1, Math.round(s.time / 60)) : 0;
    const where = s && jeu.rules ? whereIWas(s, jeu.rules, readLook(store, worldId()).name) : [];
    const short = s ? `${minutes} min de jeu, âge ${s.age}, ${s.citizens.length} habitant${s.citizens.length > 1 ? "s" : ""}.` : "";
    const line = (text: string, cls = "") => h("span", { class: `ng-where ${cls}` }, text);
    const name = line("", "ng-name");
    titleMeta.replaceChildren(...(s
      ? [h("b", {}, "Partie en cours"), name, ...(where.length ? where : [short]).map((text) => line(text))]
      : [line("Aucune partie en cours.")]));
    if (s) void page.gameName?.(worldId()).then((text) => (name.textContent = text ?? "")).catch((e) => console.warn("Game: no name", e));
    if (!s && store.getItem(saveKey(worldId()))) showProblem("save", "", document.body, store);
    titleMenu.replaceChildren(
      titleMeta,
      btn("Continuer", () => (jeu.setFree(false), jeu.lands && onLand(jeu.lands.current()), play()), "big primary"),
      ...(freeSaved() ? [btn("Continuer « Tout débloqué »", () => (jeu.setFree(true), jeu.lands && onLand(jeu.lands.freeCurrent(), true), play()), "big")] : []),
      btn("Nouvelle partie", () => askKind(!!s), "big"),
      ...(!page.ownGames && jeu.lands && jeu.lands.list().length ? [btn("Mes parties", () => openModal("games"), "big")] : []),
      ...own("title"),
      btn("Sauvegardes", () => openModal("saves"), "big"),
      btn("Paramètres", () => openModal("settings"), "big"),
      btn("Livre de la civilisation", () => openModal("livre"), "big"),
      ...own("title", true),
    );
    (titleMenu.querySelector("button") as HTMLButtonElement).disabled = !s && !(jeu.session && !jeu.free);
    setView("title");
  }

  function askKind(exists: boolean): void {
    titleMenu.replaceChildren(
      btn("Partie normale", () => askNew(exists), "big primary"),
      btn("Tout débloqué (pour tester)", () => beginFree(), "big"),
      btn("Retour", () => showTitle(), "big"),
    );
    titleMenu.querySelector<HTMLElement>(".primary")?.focus({ preventScroll: true });
  }

  /** A new free game: no story, and only the free save is erased. */
  async function beginFree(): Promise<void> {
    if (jeu.lands) {
      // a new free game has a new land too; the free game before it goes
      titleMenu.replaceChildren(h("p", { class: "zm-ask" }, "Je dessine la carte…"));
      const { code } = await jeu.lands.draw({ type: "?" });
      const old = worldId().replace(jeu.lands.shown(), jeu.lands.freeCurrent());
      jeu.setFree(true);
      jeu.forget();
      freeStore(store).removeItem(saveKey(old));
      freeStore(store).removeItem(saveIdKey(old));
      jeu.lands.open(code, true);
    } else {
      jeu.setFree(true);
      jeu.forget();
      freeStore(store).removeItem(saveKey(worldId()));
      freeStore(store).removeItem(saveIdKey(worldId()));
    }
    play();
  }

  function askNew(exists: boolean): void {
    // with lands, a new game has its own: the game in progress is kept
    if (jeu.lands || (!exists && (!jeu.session || jeu.free))) return openSetup();
    titleMenu.replaceChildren(
      h("p", { class: "zm-ask" }, "Effacer la partie en cours et recommencer ?"),
      btn("Oui, recommencer", () => openSetup(), "big danger"),
      btn("Non, garder ma partie", () => showTitle(), "big primary"),
    );
    titleMenu.querySelector<HTMLElement>(".primary")?.focus({ preventScroll: true });
  }

  // ---------- new game: difficulty and character ----------

  const setup = h("div", { class: "zm-layer zm-dim ng-layer", hidden: true });
  root.append(setup);
  function openSetup(): void {
    setup.replaceChildren(newGameScreen({
      difficulties: jeu.rules?.difficulties ?? [],
      skills: jeu.rules?.skills,
      look: readLook(store, worldId()),
      land: jeu.lands && ((chosen) => landPicker({ draw: (w) => jeu.lands!.draw(w), taken: (c) => jeu.lands!.taken(c), chosen })),
      bodies: jeu.bodies,
      portrait: (look) => jeu.portrait(look),
      back: () => (setup.hidden = true, showTitle()),
      done: (choice) => {
        setup.hidden = true;
        if (choice.land) jeu.setFree(false), jeu.lands!.open(choice.land);
        writeLook(store, worldId(), choice.look);
        jeu.prepare(choice);
        beginStory();
      },
    }));
    setup.hidden = false;
    title.hidden = true;
    setup.querySelector<HTMLElement>(".ng-go")?.focus({ preventScroll: true });
  }

  /** Entre dans le jeu (la partie gardée, ou la partie neuve du nouveau monde). */
  function play(): void {
    if (!stage.loading().done) {
      wanted = true;
      shown = 0;
      return setView("loading");
    }
    setView("none");
    stage.spin = false;
    stage.play();
  }

  // ---------- story ----------

  function storyLines(): string[] {
    const texts = jeu.rules?.texts ?? {};
    const out: string[] = [];
    for (let i = 1; texts[`story_${i}`]; i++) out.push(texts[`story_${i}`]);
    return out.length ? out : STORY_FALLBACK;
  }

  /** The whole story on one screen: one click or one key, and the game begins. */
  function beginStory(): void {
    storyText.replaceChildren(...storyLines().map((line) => h("p", {}, line)));
    setView("story");
  }

  /** La partie neuve commence : l'ancienne est effacée (et jamais avant la fin de l'histoire). */
  function endStory(): void {
    jeu.setFree(false);
    jeu.forget();
    store.removeItem(saveIdKey(worldId()));
    // with lands, the new one has no save and the older games stay
    if (!jeu.lands) store.removeItem(saveKey(worldId()));
    play();
  }

  // the button has its own click
  story.addEventListener("click", (e) => {
    if (!(e.target as HTMLElement).closest(".zm-skip")) endStory();
  });
  story.addEventListener("keydown", (e) => {
    if (e.repeat || e.code === "Tab" || (e.target as HTMLElement).closest(".zm-skip")) return;
    e.preventDefault();
    endStory();
  });

  // ---------- pause ----------

  function openPause(): void {
    stage.paused = true;
    stage.release();
    jeu.session?.save();
    pauseMenu.replaceChildren(
      btn("Reprendre", () => resume(), "big primary"),
      ...own("pause"),
      btn("Sauvegardes", () => openModal("saves"), "big"),
      btn("Paramètres", () => openModal("settings"), "big"),
      ...(jeu.tutorial && !jeu.tutorial.on ? [btn("Reprendre le tuto", () => {
        jeu.tutorial?.restart();
        resume();
      }, "big")] : []),
      btn("Livre de la civilisation", () => openModal("livre"), "big"),
      btn("Sauver et revenir au titre", () => backToTitle(), "big"),
      ...own("pause", true),
    );
    setView("pause");
  }

  function resume(): void {
    setView("none");
    stage.paused = false;
  }

  function backToTitle(then: () => void = showTitle): void {
    jeu.session?.save();
    pause.hidden = true;
    leaving = true;
    stage.leave();
    // la vue de loin revient après le fondu ; le temps reste arrêté jusque-là
    const wait = setInterval(() => {
      if (stage.mode !== "free" || stage.busy) return; // play() waits for the end of the fade
      clearInterval(wait);
      stage.paused = false;
      leaving = false;
      then();
    }, 100);
  }

  // ---------- modals: settings and the book ----------

  const keysBox = h("div", { class: "zs-keys" });
  let listening: string | null = null;
  let refused = "";

  /** Locked: a page window is doing something that cannot be left. */
  let locked = false;
  /** Which page window is shown: an answer that comes late is not put in another one. */
  let shownPage = 0;

  /** While a page window is up, the keyboard stays in it. */
  const behind = (inert: boolean) => [title, pause].forEach((layer) => (layer.inert = inert));

  function openPage(entry: Exclude<PageEntry, { go(): void }>): void {
    modal = "page";
    listening = null;
    const mine = ++shownPage;
    const alive = () => modal === "page" && shownPage === mine;
    const close = head(entry.title);
    const win: PageWindow = {
      alive,
      fill(...body) {
        if (!alive()) return false;
        modalBox.replaceChildren(close, ...body.filter((n): n is Node => !!n));
        return true;
      },
      lock(on) {
        locked = on;
        close.querySelector("button")!.disabled = on;
      },
      openSaves: () => (behind(false), openModal("saves")),
      playGame,
      async erase(running, run) {
        const fromPause = view === "pause";
        // put away first: nothing (autosave, page hidden, leaving the pause) writes it back
        if (running) jeu.forget();
        await run();
        if (view === "title") showTitle();
        if (!running || !fromPause) return true;
        // no way back into an erased game
        closeModal();
        backToTitle();
        return false;
      },
      loadAuto(slot, back) {
        askLoad(keep().getItem(autoKey(worldId(), slot)) ?? "", "cette sauvegarde", () => {
          openPage(entry);
          back();
        });
      },
    };
    behind(true);
    modalBox.replaceChildren(close);
    modalLayer.hidden = false;
    close.querySelector<HTMLElement>("button")!.focus({ preventScroll: true });
    entry.open(win);
  }

  /** The land and mode under the screens now. */
  const playing = (code: string, free: boolean) => jeu.lands?.shown() === code && jeu.free === free;

  function playGame(code: string, free: boolean): void {
    closeModal();
    if (playing(code, free)) return view === "pause" ? resume() : play();
    const apply = () => {
      showTitle();
      jeu.setFree(free);
      jeu.lands!.open(code, free);
      play();
    };
    if (view !== "pause") return apply();
    backToTitle(apply);
  }

  function openModal(m: Exclude<Modal, null>): void {
    modal = m;
    listening = null;
    modalBox.replaceChildren(...(m === "settings" ? settingsBody() : m === "saves" ? savesBody() : m === "games" ? gamesBody() : livreBody()));
    modalLayer.hidden = false;
    modalBox.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
  }

  function closeModal(): void {
    if (locked) return;
    behind(false);
    modal = null;
    listening = null;
    modalLayer.hidden = true;
    if (fromGame) return (fromGame = false), resume();
    root.querySelector<HTMLElement>(".zm-layer:not([hidden]) button:not(:disabled)")?.focus({ preventScroll: true });
  }

  const head = (text: string) => h("header", { class: "zm-head" }, h("h2", {}, text), btn("Fermer", () => closeModal(), "small"));

  // ---------- saves: the 3 autosaves, export and import ----------

  /** The text of the game in progress (in memory, else the main save). */
  const currentSave = () => (jeu.session ? serialize(jeu.session.state) : keep().getItem(saveKey(worldId())));

  function describe(s: GameState): string {
    const n = s.citizens.length;
    return `${Math.max(1, Math.round(s.time / 60))} min de jeu, âge ${s.age}, ${n} habitant${n > 1 ? "s" : ""}`;
  }

  function exportGame(): void {
    const text = currentSave();
    if (!text) return say("Aucune partie à exporter.");
    const a = h("a", { href: URL.createObjectURL(new Blob([text], { type: "application/json" })), download: fileName(worldId()) });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    say("Partie exportée dans les téléchargements.");
  }

  /** Nothing of the game in progress changes until the text is checked and the player says yes. */
  function askLoad(text: string, what: string, back = () => openModal("saves")): void {
    const { state, error } = checkSave(text, worldId());
    modalBox.replaceChildren(
      head("Sauvegardes"),
      ...(state
        ? [
          h("p", { class: "zm-ask" }, `Charger ${what} (${describe(state)}) ?`),
          h("p", { class: "zm-dimtext" }, currentSave() ? "La partie en cours sera remplacée. Exporte-la avant si tu veux la garder." : ""),
          h("nav", { class: "zm-menu" }, btn("Oui, charger", () => load(text, what.startsWith("le fichier")), "big danger"), btn("Non", back, "big primary")),
        ]
        : [h("p", { class: "zm-ask zm-save-error" }, error), h("nav", { class: "zm-menu" }, btn("Retour", back, "big primary"))]),
    );
    modalBox.querySelector<HTMLElement>(".primary")?.focus({ preventScroll: true });
  }

  /** `other`: a file, which may be another game than the one that had a name. */
  function load(text: string, other = false): void {
    const apply = () => {
      jeu.forget(); // saves the old game one last time, then drops it
      try {
        keep().setItem(saveKey(worldId()), text);
        if (other) keep().removeItem(saveIdKey(worldId()));
      } catch (e) {
        console.warn("Game: load failed", e);
        showTitle();
        return say("Le navigateur n'a plus de place : la partie n'a pas été chargée.");
      }
      showTitle();
      play();
      say("Partie chargée.");
    };
    closeModal();
    if (view !== "pause") return apply();
    backToTitle(apply);
  }

  async function importFile(file: File): Promise<void> {
    // too big: not even read
    const text = file.size > FILE_MAX ? " ".repeat(FILE_MAX + 1) : await file.text().catch(() => "");
    if (modal === "saves") askLoad(text, `le fichier « ${file.name} »`);
  }

  function savesBody(): HTMLElement[] {
    const autos = listAuto(keep(), worldId());
    const file = h("input", { type: "file", accept: ".json,application/json", hidden: true, class: "zm-save-file" });
    file.addEventListener("change", () => file.files?.[0] && void importFile(file.files[0]));
    const when = (date: number) => new Date(date).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
    return [
      head("Sauvegardes"),
      h("p", { class: "zm-dimtext" }, `Une sauvegarde automatique toutes les 2 minutes de jeu, ${AUTO_SLOTS} emplacements tournants.`),
      h("nav", { class: "zm-menu" },
        ...autos.map((a, i) => btn(`Charger l'automatique ${a.slot}${i ? "" : " (la plus récente)"}, ${when(a.date)} : ${describe(a.state)}`, () => askLoad(keep().getItem(autoKey(worldId(), a.slot)) ?? "", "cette sauvegarde"), "big zm-auto")),
        ...(autos.length ? [] : [h("p", {}, "Pas encore de sauvegarde automatique.")]),
        btn("Exporter la partie en fichier", () => exportGame(), "big"),
        btn("Importer un fichier", () => file.click(), "big"),
        file,
      ),
    ];
  }

  /** Un curseur : il règle tout de suite, et dit sa valeur à côté. */
  function toggle(key: "calm" | "shapes", label: string): HTMLElement {
    const b = h("button", { type: "button", class: `zm-btn small${settings[key] ? " on" : ""}`, attrs: { id: `zs-${key}`, "aria-pressed": String(settings[key]) }, onclick: () => {
      settings = { ...settings, [key]: !settings[key] };
      commit();
      b.classList.toggle("on", settings[key]);
      b.setAttribute("aria-pressed", String(settings[key]));
    } }, label);
    return b;
  }

  function muteButton(): HTMLElement {
    const b = h("button", { type: "button", class: `zm-btn small${settings.muted ? " on" : ""}`, attrs: { id: "zs-muted", "aria-pressed": String(settings.muted) }, onclick: () => {
      settings = { ...settings, muted: !settings.muted };
      commit();
      b.classList.toggle("on", settings.muted);
      b.setAttribute("aria-pressed", String(settings.muted));
      b.textContent = settings.muted ? "Son coupé" : "Couper le son";
    } }, settings.muted ? "Son coupé" : "Couper le son");
    return b;
  }

  function slider(label: string, key: "brightness" | "textScale" | "cameraSpeed" | "startZoom" | VolumeKey, say: (v: number) => string, note = ""): HTMLElement {
    const lim = key in LIMITS ? LIMITS[key as keyof typeof LIMITS] : LIMITS.volume;
    const out = h("output", {}, say(settings[key]));
    const input = h("input", { type: "range", min: String(lim.min), max: String(lim.max), step: String(lim.step), value: String(settings[key]), id: `zs-${key}` });
    input.addEventListener("input", () => {
      settings = { ...settings, [key]: Number(input.value) };
      out.textContent = say(settings[key]);
      commit();
    });
    return h("div", { class: "zs-row" }, h("label", { htmlFor: `zs-${key}` }, label), input, out, note ? h("p", { class: "zs-note" }, note) : null);
  }

  function settingsBody(): HTMLElement[] {
    const desc = h("p", { class: "zs-note" }, describeQuality(settings.quality));
    const seg = h("div", { class: "zs-seg", attrs: { role: "group", "aria-label": "Qualité" } });
    const draw = () => seg.replaceChildren(...QUALITIES.map((q: Quality) =>
      h("button", { type: "button", class: `zm-btn small${q === settings.quality ? " on" : ""}`, attrs: { "aria-pressed": String(q === settings.quality) }, onclick: () => {
        settings = { ...settings, quality: q };
        commit();
        desc.textContent = describeQuality(q);
        draw();
      } }, q[0].toUpperCase() + q.slice(1))));
    draw();
    const rate = h("div", { class: "zs-seg", attrs: { role: "group", "aria-label": "Images par seconde" } });
    const drawRate = () => rate.replaceChildren(...FPS_LIMITS.map((f) =>
      h("button", { type: "button", class: `zm-btn small${f === settings.fps ? " on" : ""}`, attrs: { "aria-pressed": String(f === settings.fps) }, onclick: () => {
        settings = { ...settings, fps: f };
        commit();
        drawRate();
      } }, f ? String(f) : "Sans limite")));
    drawRate();
    const woods = h("div", { class: "zs-seg", attrs: { role: "group", "aria-label": "Bois des chemins" } });
    const drawWoods = () => woods.replaceChildren(...WOOD_STYLES.map((w) =>
      h("button", { type: "button", class: `zm-btn small${w === settings.wood ? " on" : ""}`, attrs: { "aria-pressed": String(w === settings.wood) }, onclick: () => {
        settings = { ...settings, wood: w };
        commit();
        drawWoods();
      } }, { paves: "Pavés", refendus: "Rondins", planches: "Planches" }[w])));
    drawWoods();
    const note = h("p", { class: "zs-note ok", role: "status" });
    drawKeys();
    return [
      head("Paramètres"),
      h("div", { class: "zs-scroll" },
        h("h3", {}, "Image"),
        stage.flat ? null : h("div", { class: "zs-row" }, h("label", {}, "Qualité"), seg, desc),
        h("div", { class: "zs-row" }, h("label", {}, "Images par seconde"), rate, h("p", { class: "zs-note" }, "Une limite fait moins chauffer l'ordinateur. Le jeu va à la même vitesse.")),
        ...(stage.flat ? [] : [
          slider("Luminosité", "brightness", (v) => `${Math.round(v * 100)} %`),
          h("div", { class: "zs-row" }, h("label", {}, "Bois des chemins"), woods),
        ]),
        ...(stage.own?.rows() ?? []),
        h("h3", {}, "Confort"),
        slider("Taille des textes et des boutons", "textScale", (v) => `${Math.round(v * 100)} %`),
        slider("Vitesse de la caméra", "cameraSpeed", (v) => `× ${v.toFixed(1).replace(".", ",")}`),
        slider("Zoom au départ (loin à près)", "startZoom", (v) => `environ ${Math.round(720 / v)} cases de haut`),
        h("h3", {}, "Son"),
        slider("Musique", "musicVolume", (v) => `${Math.round(v * 100)} %`),
        slider("Ambiance", "ambienceVolume", (v) => `${Math.round(v * 100)} %`),
        slider("Bruitages", "effectsVolume", (v) => `${Math.round(v * 100)} %`),
        slider("Boutons et alertes", "uiVolume", (v) => `${Math.round(v * 100)} %`),
        muteButton(),
        h("h3", {}, "Confort"),
        toggle("calm", "Moins d'animations"),
        toggle("shapes", "Signes avec une forme en plus de la couleur"),
        h("h3", {}, "Touches"),
        h("p", { class: "zs-note" }, "Clique sur une touche, puis appuie sur la nouvelle. Échap annule."),
        keysBox,
        h("div", { class: "zs-foot" }, btn("Remettre par défaut", () => {
          settings = defaultSettings();
          stage.own?.reset();
          commit();
          openModal("settings");
          modalBox.querySelector(".zs-note.ok")!.textContent = "Réglages remis par défaut.";
        }, "danger small"), note)),
    ];
  }

  function drawKeys(): void {
    // a game with no quick bar does not list its keys
    const listed = jeu.quickBar === false ? ACTIONS.filter((a) => a.group !== "Barre rapide") : ACTIONS;
    const warn = keyWarnings(settings.keys, listed);
    const row = (a: (typeof ACTIONS)[number]) =>
      h("div", { class: `zs-key${warn[a.id] ? " warn" : ""}` },
        h("span", {}, a.label),
        h("button", { type: "button", class: `zm-btn small key${listening === a.id ? " on" : ""}`, dataset: { action: a.id }, onclick: () => {
          listening = listening === a.id ? null : a.id;
          refused = "";
          drawKeys();
        } }, listening === a.id ? "Appuie sur une touche…" : keyLabel(settings.keys[a.id], layout)),
        warn[a.id] ? h("em", {}, warn[a.id]) : null);
    const clashes = Object.keys(warn).length;
    keysBox.replaceChildren(
      ...(refused ? [h("p", { class: "zs-alert" }, refused)] : []),
      ...(clashes ? [h("p", { class: "zs-alert" }, `${clashes} touches en conflit : elles sont marquées en dessous.`)] : []),
      ...KEY_GROUPS.filter((g) => listed.some((a) => a.group === g)).flatMap((g) => [h("h4", {}, g), ...listed.filter((a) => a.group === g).map(row)]),
      ...(stage.own?.keys ?? []).map(([key, what]) => h("div", { class: "zs-key" }, h("span", {}, what), h("kbd", {}, key))),
      h("p", { class: "zs-note" }, `Fixes : ${detailMode.stays ? "Alt (contenu des réserves, puis ouvriers, lits et porteurs, puis rien)" : "Alt tenu (voir les réglages des bâtiments)"}, Échap (pause, fermer), flèches (marcher), souris (clic : récolter, bâtir, poser ; droit : retirer ; molette : zoom).`),
    );
  }

  function gamesBody(): HTMLElement[] {
    return [head("Mes parties"), gamesList({
      lands: jeu.lands!,
      describe,
      play(code) {
        closeModal();
        jeu.setFree(false);
        jeu.lands!.open(code);
        showTitle();
        play();
      },
      again: () => openModal("games"),
    })];
  }

  function livreBody(): HTMLElement[] {
    const found = new Set(foundIds(keep(), worldId()));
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

  // ---------- keys ----------

  /** Échap : ferme ce qui est ouvert, sinon met en pause. Vrai si la touche est prise. */
  function escape(): boolean {
    if (leaving) return true;
    if (modal) {
      closeModal();
      return true;
    }
    if (orders.isOpen) {
      orders.close();
      return true;
    }
    if (research.isOpen) {
      research.close();
      return true;
    }
    if (view === "pause") {
      resume();
      return true;
    }
    if (view !== "none") return true;
    if (stage.mode !== "player" || jeu.hasTool) return false;
    if (jeu.closeTop()) return true; // une fenêtre du jeu était ouverte
    openPause();
    return true;
  }

  const typing = (t: EventTarget | null) => !!(t as HTMLElement | null)?.closest?.("input[type=text], select, textarea");

  function onKey(e: KeyboardEvent): void {
    const down = e.type === "keydown";
    if (down && listening) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.code !== FIXED_KEYS.close) {
        const got = capture(listening, e);
        if (!got) return; // Ctrl seul : on attend la lettre
        refused = "refused" in got ? got.refused : "";
        if ("code" in got) settings = { ...settings, keys: { ...settings.keys, [listening]: got.code } };
      }
      listening = null;
      commit();
      drawKeys();
      return;
    }
    if (down && e.code === FIXED_KEYS.close) {
      if (!e.repeat && escape()) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
      return;
    }
    const inside = root.contains(e.target as Node);
    const action = actionOf(settings.keys, e);
    if (down && blocking()) {
      const open = action === "recherche" && research.isOpen ? research : action === "commandes" && orders.isOpen ? orders : null;
      if (open && !modal && view === "none" && !leaving) {
        // la touche ferme la fenêtre qu'elle a ouverte
        if (!e.repeat) open.close();
        e.preventDefault();
        e.stopImmediatePropagation();
      } else if (!inside) e.stopImmediatePropagation(); // dans un menu, les touches ne vont pas au jeu
      return;
    }
    if (stage.mode !== "player" || typing(e.target) || view !== "none" || modal || leaving) return;
    if (down && action === "recherche" && !e.repeat && !e.ctrlKey) {
      research.toggle();
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    if (down && action === "commandes" && !e.repeat && !e.ctrlKey) {
      orders.toggle();
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
  }
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("keyup", onKey, true);
  // dans nos écrans, les touches ne montent pas jusqu'au jeu
  for (const type of ["keydown", "keyup"]) root.addEventListener(type, (e) => e.stopPropagation());
  // un clic ailleurs annule le choix d'une touche
  root.addEventListener("pointerdown", (e) => {
    if (listening && !(e.target as HTMLElement).closest(".zs-key button")) {
      listening = null;
      drawKeys();
    }
  });

  // ---------- each frame ----------

  const LOOK_MS = 60;
  let prev = stage.mode;
  const frame = () => {
    if (stage.mode !== prev) {
      if (stage.mode === "player" && prev === "free") stage.zoom(settings.startZoom);
      if (stage.mode !== "player") {
        research.close();
        orders.close();
      }
      prev = stage.mode;
    }
    root.dataset.mode = stage.mode;
    research.update();
    orders.update(stage.mode === "player" && view === "none" && !modal && !leaving && !research.isOpen);
    loadStep();
    // only the bar of the start and the research window move by themselves; the rest is looked at a few times a second
    if (view === "loading" || research.isOpen) requestAnimationFrame(frame);
    else setTimeout(frame, LOOK_MS);
  };
  requestAnimationFrame(frame);

  // ---------- the book ----------

  let toastTimer = 0;
  function say(text: string, ms = 4000): void {
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => (toast.hidden = true), ms);
  }

  // le jeu seul : la barre de chargement couvre le monde jusqu'au titre
  shown = 0;
  setView("loading");
  document.documentElement.classList.add("jeu-menus");

  return {
    start() {
      started = true;
      // la page a lu ses fichiers (le rendu, les modèles) : les paramètres du joueur passent après
      commit();
    },
    livre: {
      trouver(id) {
        const fresh = markFound(keep(), worldId(), id);
        const t = TROUVAILLES.find((x) => x.id === id);
        if (fresh && t) say(`Livre de la civilisation : ${t.nom}`);
        if (fresh && modal === "livre") openModal("livre");
        return fresh;
      },
      trouvees: () => foundIds(keep(), worldId()),
    },
    settings: () => settings,
    play,
    say,
  };
}
