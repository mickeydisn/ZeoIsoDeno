/// <reference lib="dom" />
/**
 * The screen of the game in a page: the hud, the tutorial, the day, the windows and the cards, put together in `host`.
 * It shows what the controller tells and sends back what the player asks; it never changes the game itself.
 */
import type { Outing } from "@iso-engine/game/towns/outings.ts";
import { say } from "@iso-engine/game/rules.ts";
import type { GameState, Placed, Point, Rules } from "@iso-engine/game/types.ts";
import { bookWindow } from "../../book/bookWindow.ts";
import { buildIconUrl } from "../../pictures/buildIcons.ts";
import { showChoice } from "../../windows/choiceCard.ts";
import { dayInfo } from "../../day/dayText.ts";
import type { WindowHost } from "../../dock/windows.ts";
import { flyToBag } from "../../windows/flyReward.ts";
import { freePanel } from "../../games/freePanel.ts";
import { HelpCard } from "../../help/helpCards.ts";
import { iconUrl } from "../../../itemIcons.ts";
import { keyText } from "../../messages/keyTexts.ts";
import { EndScreen } from "../../launch/endScreen.ts";
import { launchWindow } from "../../launch/launchWindow.ts";
import { mapWindow } from "../../map/mapWindow.ts";
import { FollowMap } from "../../map/followMap.ts";
import { oneBox } from "../../messages/oneBox.ts";
import { OutingView } from "../../windows/outingView.ts";
import { rankBanner } from "../../messages/rankBanner.ts";
import type { GameSession, SaveTrouble, Store } from "../../games/session.ts";
import { sound } from "../../sound/sound.ts";
import type { StageMode } from "../../menus/stage.ts";
import { saveProblem } from "../../start/saveProblem.ts";
import { travelWindow } from "../../travel/travelWindow.ts";
import { TutorialView } from "../../messages/tutorialView.ts";
import { type Box, clearSpot } from "../world/clearSpot.ts";
import { DetailView } from "./detailView.ts";
import type { DayFace, HudFace, MakeLook, WindowsFace } from "./hudFace.ts";
import type { Pinned } from "../world/scene.ts";
import type { Said } from "./messages.ts";
import type { PlayScreen, ScreenAsks, ScreenFrame, Spot } from "./screen.ts";
import { listen } from "../../events.ts";

/** The pictures of what was picked fly at most this often (ms). */
const FLY_EVERY = 450;

const WINDOWS = [mapWindow, bookWindow, launchWindow, travelWindow];

export class PageScreen implements PlayScreen {
  hud!: HudFace;
  tutorial: TutorialView | null = null;
  private day!: DayFace;
  windows!: WindowsFace;
  private rules: Rules | null = null;
  private asks!: ScreenAsks;
  private panel: ReturnType<typeof freePanel> | null = null;
  private trips!: OutingView;
  private details = new DetailView();
  readonly ending = new EndScreen(() => this.windows.toggle("travel"));
  private cards = new HelpCard();
  /** The small map: it follows the player. */
  private follow!: FollowMap;
  private playing = false;
  private flewAt = 0;
  private later: WindowHost | null = null;

  /** `host`: the element that holds the world. `store`: where the tutorial keeps how far it went. `look`: makes the interface. */
  constructor(private host: HTMLElement, private store: Store, private look: MakeLook) {}

  build(rules: Rules, asks: ScreenAsks): void {
    this.asks = asks;
    this.follow = new FollowMap(asks.scene, () => this.openMap());
    const words = (code: string, vars?: Record<string, string | number>) => keyText(code, say(rules, code, vars), vars);
    this.panel = freePanel(this.host, asks.session, () => {
      const s = asks.session();
      if (s) this.hud.render(s.state);
    });
    ({ hud: this.hud, windows: this.windows, day: this.day } = this.look(this.host, rules, words, asks.hud, WINDOWS));
    this.tutorial = new TutorialView(rules, words, this.store, { go: (t) => asks.goToThing(t), visit: (n) => asks.visited(n) });
    this.trips = new OutingView(() => asks.goToOuting());
    this.keepOff(() => this.hud.cards());
    this.hud.takeCards({ tutorial: this.tutorial, help: this.cards });
    this.hud.root.append(this.trips.root, this.tutorial.arrow, this.windows.root, this.follow.root, this.ending.root);
    this.rules = rules;
    listen("zeoiso-town", () => this.windows.toggle("city"));
    window.addEventListener("keydown", (e) => {
      if (!this.playing || e.repeat || e.ctrlKey || (e.target as HTMLElement).closest?.("input, select, textarea")) return;
      if (this.windows.key(e)) e.preventDefault(), sound.play("menu");
    });
  }

  /** The big map; before the age that brings it, the small one shows the next zoom. */
  private openMap(): void {
    if (this.later && mapWindow.visible(this.later)) return this.windows.toggle("map");
    this.follow.cycle();
    this.hud.message(this.later && this.later.state.age >= 2 ? "Explore : la grande carte vient avec ta première trouvaille." : "La grande carte vient à l'âge 2.", "info");
  }

  /** The arrow over the ground stands off the cards, and the outing is a line of the page; the cards are measured a few times a second. */
  private keepOff(cards: () => Box[]): void {
    let taken: Box[] = [], at = -1e9;
    const now = () => performance.now() - at < 200 ? taken : (at = performance.now(), taken = cards());
    this.tutorial!.clear = (want) => {
      // the line of the outing comes at any moment: read each time
      const { x, y, width: w, height: h } = this.trips.root.getBoundingClientRect();
      return clearSpot(want, w ? [...now(), { x, y, w, h }] : now(), innerWidth, innerHeight);
    };
  }

  get speed(): number {
    return this.day.speed;
  }

  get learning(): boolean {
    return !!this.tutorial?.learning;
  }

  mode(mode: StageMode, free: boolean): void {
    this.playing = mode === "player";
    this.host.classList.toggle("jeu", mode !== "free" && !!this.rules);
    this.panel?.show(free && mode !== "free");
    if (this.rules && mode === "free") this.hud.show(false);
  }

  entered(mode: StageMode, free: boolean): void {
    this.host.classList.add("jeu");
    this.hud.show(mode === "player");
    // from the sky only the map stays
    (mode === "satellite" ? this.host : this.hud.root).append(this.follow.root);
    this.panel?.show(free);
  }

  setFree(free: boolean): void {
    if (this.tutorial) this.tutorial.hidden = this.tutorial.arrow.hidden = free;
    this.panel?.show(false);
  }

  detail(dt: number, on: boolean, s: GameState, rules: Rules, at: (p: Placed) => Point | null, pinned?: Pinned): void {
    if (!this.details.root.isConnected) this.host.append(this.details.root);
    this.details.on = on;
    this.details.update(dt, s, rules, at, pinned);
    this.follow.frame(dt, s, rules);
  }

  blink(id: number): void {
    this.details.blink(id);
  }

  frame({ dt, state, rules, free }: ScreenFrame): void {
    this.hud.render(state);
    showChoice(state, rules, this.asks.hud.act);
    this.day.render(dayInfo(state, rules));
    const later = { ...this.asks.windowHost(), land: this.asks.scene.land };
    this.later = later;
    this.windows.update(later);
    this.ending.update(state, rules);
    this.cards.update(state, rules, dt, !free && !state.planet && !!this.tutorial?.on);
    oneBox(this.learning);
  }

  outing(o: Outing | null, spot: ReturnType<Spot>, held: number, reward: string): void {
    this.hud.root.classList.toggle("storm", o?.kind === "storm");
    this.trips.update(o, !!spot, held, reward);
  }

  teach(s: GameState, tool: string | null, spot: Spot): void {
    let target: Point | null = null;
    this.tutorial?.update(s, tool, (g) => {
      const at = spot(g);
      target = at?.land ?? null;
      return at;
    });
    this.follow.target = target;
  }

  wantBridge(seed: number): void {
    this.tutorial?.wantBridge(seed);
  }

  tell(said: Said): void {
    switch (said.kind) {
      case "message":
        return this.hud.message(said.text, said.tone);
      case "banner":
        return rankBanner(said.name, said.gives);
      case "gain":
        return this.hud.gain(said.item, said.n);
      case "sound":
        return void sound.play(said.name);
      case "cheer": {
        const builds = (said.builds ?? []).map((id) => this.rules!.builds.find((b) => b.id === id)!).map(buildIconUrl);
        return this.hud.celebrate(said.text, said.title, [...(said.items ?? []).map(iconUrl), ...builds]);
      }
    }
  }

  fly(item: string, from: Point): void {
    const now = performance.now();
    if (now - this.flewAt < FLY_EVERY) return;
    this.flewAt = now;
    flyToBag(this.hud.root, from, item);
  }

  flyOuting(item: string): void {
    this.trips.fly(item);
  }

  closeWindow(): boolean {
    return this.windows.close();
  }

  windowSays(text: string): void {
    this.windows.say(text);
  }

  trouble(trouble: SaveTrouble, session: GameSession): void {
    saveProblem(trouble, session);
  }
}
