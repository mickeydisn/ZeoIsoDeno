import { type PageEntry, type PageMenus } from "./pageEntries.ts";
import { type GameHost, type GameStage } from "./stage.ts";
import { type GameState } from "@iso-engine/game/types.ts";
import { OrdersUi } from "../windows/ordersWindow.ts";
import { ResearchUi } from "../research/window/researchWindow.ts";
import { type KeyedStore } from "../games/packedStore.ts";
import { type Layout, type Settings } from "../games/settings.ts";
import type { Store } from "../games/session.ts";

/** The state and the functions the screens of the menus share (menus/*.ts). Filled by mountMenus. */
export type View = "loading" | "title" | "story" | "pause" | "none";
export type SettingsTab = "image" | "son" | "confort" | "touches";
export type Modal = "settings" | "saves" | "page" | null;

export interface MenuCtx {
  askLoad: (text: string, what: string, back?: () => void) => void;
  backToTitle: (then?: () => void) => void;
  closeModal: () => void;
  commit: () => void;
  describe: (s: GameState) => string;
  direct: boolean;
  drawKeys: () => void;
  endStory: () => void;
  /** "Exporter" and "Importer"; `back`: where a file the player does not load returns. */
  filesRow: (back: () => void) => HTMLElement;
  enterGame: () => void;
  fromGame: boolean;
  head: (text: string) => HTMLElement;
  jeu: GameHost;
  keep: () => Store;
  layout: Layout;
  leaving: boolean;
  listening: string | null;
  loadBar: HTMLElement;
  loadStep: () => void;
  loadText: HTMLElement;
  loading: HTMLElement;
  locked: boolean;
  modal: Modal;
  modalBox: HTMLElement;
  modalLayer: HTMLElement;
  openModal: (m: Exclude<Modal, null>) => void;
  openPage: (entry: Exclude<PageEntry, { go(): void }>) => void;
  openPause: () => void;
  openSetup: () => void;
  orders: OrdersUi;
  own: (where: "title" | "pause", last?: boolean) => Node[];
  page: PageMenus;
  pause: HTMLElement;
  pauseMenu: HTMLElement;
  play: () => void;
  playGame: (code: string, free: boolean) => void;
  refused: string;
  research: ResearchUi;
  resume: () => void;
  root: HTMLElement;
  savedGame: () => GameState | null;
  savesBody: () => HTMLElement[];
  say: (text: string, ms?: number) => void;
  setView: (v: View) => void;
  settings: Settings;
  settingsBody: () => HTMLElement[];
  /** The tab of "Paramètres" shown; kept while the window is drawn again. */
  settingsTab: SettingsTab;
  showTitle: () => void;
  shown: number;
  shownPage: number;
  stage: GameStage;
  started: boolean;
  store: KeyedStore;
  story: HTMLElement;
  storyText: HTMLElement;
  title: HTMLElement;
  titleMenu: HTMLElement;
  titleMeta: HTMLElement;
  toast: HTMLElement;
  view: View;
  wanted: boolean;
  /** Runs `then` once the rules are read. */
  withRules: (then: () => void) => void;
  worldId: () => string;
}
