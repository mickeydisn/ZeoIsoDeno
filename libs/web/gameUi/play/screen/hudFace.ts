/** What the play controller asks of the interface of a page, and what the interface asks of it. Types only. */
import type { Action, BuildConfSet, GameState, Rules } from "@iso-engine/game/types.ts";
import type { DayInfo } from "../../day/dayText.ts";
import type { Speed } from "../../day/speed.ts";
import type { WindowDef, WindowHost } from "../../dock/windows.ts";
import type { HelpCard } from "../../help/helpCards.ts";
import type { TutorialView } from "../../messages/tutorialView.ts";
import type { Box } from "../world/clearSpot.ts";

export type Say = (code: string, vars?: Record<string, string | number>) => string;

export interface HudHandlers {
  act(a: Action): void;
  craft(recipe: string, n: number): void;
  /** Tidies the bag. */
  sort(): void;
  set(id: number, set: BuildConfSet): void;
  cancel(index: number): void;
  newGame(): void;
  build(id: string): void;
  /** Takes a built monument in hand, to set it elsewhere. */
  move?(id: number): void;
  /** Takes a monument down, the player having confirmed it. */
  remove?(id: number): void;
  path(): void;
  research(id: string): void;
  take(id: number, item: string, n: number): void;
  deposit(id: number, item: string, n: number): void;
  /** The camera goes to this building. */
  goTo(id: number): void;
}

/** What is said beside the pointer. */
export interface Tip {
  name: string;
  /** "Donne 3 Bois" */
  gives: string;
  /** "Tenir le clic : couper", or "Trop loin". */
  hint: string;
  far: boolean;
  item: string | null;
  /** More lines: what the building reaches, the places to work. */
  more?: string[];
  /** `gives` said with a picture for each thing. */
  goods?: { label: string; list: { id: string; text: string }[] };
  /** A short word said beside the name. */
  mark?: string;
  /** Nothing moves by itself: the lines of `more` say why, in the colour of a warning. */
  blocked?: boolean;
}

export interface HudFace {
  readonly root: HTMLElement;
  show(on: boolean): void;
  readonly panelOpen: boolean;
  togglePanel(): void;
  toggleBuilds(): void;
  toggleFlows(): void;
  /** The window "Journal" on a tab: opens it, or closes it when that tab is shown. */
  toggleJournal(tab?: "quetes" | "trouvailles"): void;
  closeJournal(): void;
  toggleHelp(): void;
  /** The key of a head tab: as a click on it, once the game has that tab. */
  keyTab(id: string): void;
  openDepot(id: number): void;
  closePanel(): void;
  /** Escape: false when nothing was open. */
  closeTop(): boolean;
  setTool(tool: string | null): void;
  prompt(text: string): void;
  message(text: string, kind?: "info" | "bad" | "good", item?: string): void;
  gain(item: string, n: number): void;
  celebrate(text: string, title?: string, pictures?: string[]): void;
  tip(t: Tip | null, x?: number, y?: number): void;
  /** The bar that fills while the click is held (0 to 1; null: none). */
  holding(part: number | null, x?: number, y?: number): void;
  render(s: GameState): void;
  /** The boxes of its cards, that no mark may cover. */
  cards(): Box[];
  /** It draws "À faire", the visitor and the help itself, from these. */
  takeCards(from: { tutorial: TutorialView; help?: HelpCard }): void;
}

/** The windows of the later systems. */
export interface WindowsFace {
  readonly root: HTMLElement;
  readonly isOpen: boolean;
  say(text: string): void;
  toggle(id: string): void;
  /** True when a window was open. */
  close(): boolean;
  key(e: KeyboardEvent): boolean;
  update(host: WindowHost): void;
}

export interface DayFace {
  readonly root: HTMLElement;
  readonly speed: Speed;
  set(speed: Speed): void;
  render(d: DayInfo): void;
}

/** The interface of a page. */
export interface ScreenLook {
  hud: HudFace;
  windows: WindowsFace;
  day: DayFace;
}
export type MakeLook = (host: HTMLElement, rules: Rules, words: Say, on: HudHandlers, windows: WindowDef[]) => ScreenLook;
