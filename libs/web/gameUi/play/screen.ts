/**
 * The screen of the game (texts, windows, bars) as the play controller sees it. pageScreen.ts shows it in a page;
 * the tests give one that only writes down what it is told.
 */
import type { Suggestion } from "@iso-engine/game/assistant.ts";
import type { Outing } from "@iso-engine/game/outings.ts";
import type { Clock } from "@iso-engine/game/clock.ts";
import type { GameState, Placed, Point, Rules } from "@iso-engine/game/types.ts";
import type { WindowHost } from "../dock/windows.ts";
import type { Hud, HudHandlers } from "../hud.ts";
import type { GameSession, SaveTrouble } from "../session.ts";
import type { StageMode } from "../stage.ts";
import type { Guide } from "../tutorial.ts";
import type { TutorialView } from "../tutorialView.ts";
import type { Said } from "./messages.ts";
import type { GameScene, Pinned } from "./scene.ts";

/** The part of the hud the controller speaks to. */
export type HudView = Pick<
  Hud,
  | "aimTool" | "closePanel" | "closeTop" | "holding" | "message" | "openDepot" | "opensSites" | "prompt" | "render"
  | "setHotbar" | "setTool" | "tip" | "toggleBuilds" | "toggleFlows" | "toggleHelp" | "toggleJournal" | "togglePanel"
>;

/** A thing the tutorial, an alert or an outing sends the player to. */
export interface Target {
  place?: number;
  item?: string;
  research?: string;
}

/** What the player asks from the screen: given once by the controller. */
export interface ScreenAsks {
  hud: HudHandlers;
  /** The world, for a map that follows the player: only read. */
  scene: Pick<GameScene, "land" | "camera" | "player" | "mode" | "shift">;
  /** The game now (null: none), for the parts that look at it when clicked. */
  session(): GameSession | null;
  /** Looks at what a line of the tutorial speaks of. */
  goToThing(t: Target): void;
  /** Looks at the place of the outing. */
  goToOuting(): void;
  /** A guided visit is over. */
  visited(n: number): void;
  /** What the windows of the later systems see and may ask. */
  windowHost(): WindowHost;
  /** Lays the assistant's advice as a plan; the text of the refusal, or "". */
  plan(s: Suggestion): string;
}

/** One frame of a game played. */
export interface ScreenFrame {
  dt: number;
  state: GameState;
  rules: Rules;
  /** Everything unlocked: no advice for beginners. */
  free: boolean;
}

export interface PlayScreen {
  /** The hud; only read once `build` is done. */
  readonly hud: HudView;
  /** The tutorial, for the menus (start it again, leave it); null when the screen has none. */
  readonly tutorial: TutorialView | null;
  /** The rules are read: the screen is made. */
  build(rules: Rules, asks: ScreenAsks): void;
  /** The game speed chosen by the player (1, 2, 3). */
  readonly speed: number;
  /** The first steps are being taught: nothing else asks for the player's eye. */
  readonly learning: boolean;
  /** The view changed: the game's screen shows on foot only. */
  mode(mode: StageMode, free: boolean): void;
  /** A game is on: shown at once, before its first frame. */
  entered(mode: StageMode, free: boolean): void;
  /** Going from the normal games to the free ones, or back. */
  setFree(free: boolean): void;
  /** The hour, on its little plate. */
  clock(clock: Clock, rules: Rules): void;
  /** Every frame, shown or not: the pictures over the buildings while `on` (Alt held). `at`: a building in the window, or null; `pinned`: they go with the picture of the land. */
  detail(dt: number, on: boolean, s: GameState, rules: Rules, at: (p: Placed) => Point | null, pinned?: Pinned): void;
  /** The rings that say "settings pasted here". */
  blink(id: number): void;
  /** Every frame of a game played: bars, windows, cards. */
  frame(f: ScreenFrame): void;
  /** The outing of the moment: its mark at `spot` (in the picture of the world), its bar, its reward. */
  outing(o: Outing | null, spot: ReturnType<Spot>, held: number, reward: string): void;
  /** The tutorial: its line, and its arrow over what `spot` finds. */
  teach(s: GameState, tool: string | null, spot: Spot): void;
  /** Water stops the player's first trail: the tutorial speaks of the bridge. */
  wantBridge(seed: number): void;
  /** Says what happened. */
  tell(said: Said): void;
  /** What was picked flies from `from` (in the picture of the world) to the bag. */
  fly(item: string, from: Point): void;
  /** The reward of an outing flies to the bag. */
  flyOuting(item: string): void;
  /** Closes the window on top; false: none was open. */
  closeWindow(): boolean;
  /** The text of a refusal, inside the window that asked ("": none). */
  windowSays(text: string): void;
  /** The game cannot be saved. */
  trouble(trouble: SaveTrouble, session: GameSession): void;
}

/** Where a thing of the tutorial is, in the picture of the world. */
export type Spot = (g: Guide) => { x: number; y: number; width: number; height: number; /** The same, on the ground. */ land?: Point } | null;
