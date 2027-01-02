/** Joins the rules (session.ts), the drawing (scene.ts) and the screen (screen.ts): testable without pictures. */
import { type Outing, outingNow } from "@iso-engine/game/towns/outings.ts";
import { settle } from "@iso-engine/game/goals/parts.ts";
import { copiedFrom, HOME, planetOf, rulesOn } from "@iso-engine/game/land/planets.ts";
import { startSpot } from "@iso-engine/game/land/startSpot.ts";
import { citizenTrade } from "@iso-engine/game/people/trades.ts";
import { RANKS } from "@iso-engine/game/towns/cityRules.ts";
import type { Action, GameEvent, Point, Rules, WorldView } from "@iso-engine/game/types.ts";
import type { PlanetDef } from "@iso-engine/game/types/world.ts";
import { freeRules, freeStore, unlockAll } from "../games/freePlay.ts";
import { GameSession, type Store } from "../games/session.ts";
import { sound } from "../sound/sound.ts";
import type { GameHost, GameLands, StageMode } from "../menus/stage.ts";
import { readLook } from "../start/heroLook.ts";
import type { NewGameChoice } from "../start/newGameScreen.ts";
import { Asks } from "./input/asks.ts";
import { Controls } from "./input/controls.ts";
import { PlayLoop } from "./playLoop.ts";
import { Gather } from "./tools/gather.ts";
import { GuideSpot } from "./world/guideSpot.ts";
import { Hand } from "./tools/hand.ts";
import { momentsSaid, saidOf } from "./screen/messages.ts";
import { PlantKeeper } from "./world/plants.ts";
import type { RouteHand, TownLaying } from "./tools/route.ts";
import type { GameScene } from "./world/scene.ts";
import type { PlayScreen } from "./screen/screen.ts";
import { SoundScape } from "./world/soundScape.ts";
import { Tips } from "./screen/tips.ts";
import { worldViewOf } from "./world/worldView.ts";

const FIRE_NEAR = 14;
/** What the mayor's own hands and bag do: not said to the player. */
const HIS: ReadonlySet<GameEvent["type"]> = new Set(["refused", "gain", "queued", "crafted", "cancelled", "taken", "deposited"]);

/** What a page gives to play a game. */
export interface PlayOptions {
  scene: GameScene;
  screen: PlayScreen;
  store: Store;
  /** The name of the world drawn: `<map>-<land code>`. One game for each. */
  worldId: () => string;
  /** Reads the rules (loadPlay.ts). */
  rules: () => Promise<Rules>;
  route: RouteHand;
  laying: TownLaying;
  /** Called when a game is entered: reads the sounds, past the title screen (loadPlay.ts). */
  sounds?: () => void;
  bodies?: { id: string; name: string }[];
  portrait?: (look: NewGameChoice["look"]) => string | null;
  /** A page with a path bar: the path key opens and closes it. */
  pathKey?: () => void;
}

export class PlayController extends PlayLoop implements GameHost {
  readonly scene: GameScene;
  readonly screen: PlayScreen;
  readonly route: RouteHand;
  readonly laying: TownLaying;
  readonly view: WorldView;
  readonly bodies: { id: string; name: string }[];
  get pathKey(): (() => void) | undefined {
    return this.o.pathKey;
  }
  readonly portrait: (look: NewGameChoice["look"]) => string | null;
  readonly hand: Hand;
  readonly gather: Gather;
  readonly guide: GuideSpot;
  readonly controls: Controls;
  readonly ready: Promise<void>;
  session: GameSession | null = null;
  rules: Rules | null = null;

  lands?: GameLands;
  /** Given by the page: the dry ground nearest to a point of the map of this game. */
  dry?: (at: Point) => Point;
  onPlanet: (planet: PlanetDef | null, seed: number) => void = () => {};

  private baseRules: Rules | null = null;
  private whole: Rules | null = null;
  private shownPlanet: string = HOME;
  private chosen: NewGameChoice | null = null;
  protected tips: Tips;
  protected plants: PlantKeeper;
  protected soundScape: SoundScape;

  constructor(private o: PlayOptions) {
    super();
    this.scene = o.scene;
    this.screen = o.screen;
    this.route = o.route;
    this.laying = o.laying;
    this.bodies = o.bodies ?? [];
    this.portrait = o.portrait ?? (() => null);
    this.view = worldViewOf(o.scene.land);
    this.tips = new Tips(this);
    this.hand = new Hand(this, this.tips);
    this.gather = new Gather(this);
    this.plants = new PlantKeeper(o.scene);
    this.guide = new GuideSpot(o.scene);
    this.controls = new Controls(this);
    this.soundScape = new SoundScape(sound, o.scene);
    this.route.onNeedBridge = () => this.session && this.screen.wantBridge(this.session.state.seed);
    this.route.onLaid = (line) => this.hand.history.record({ kind: "made", pieces: [], line });
    o.scene.watch(() => this.session?.state ?? null);
    o.scene.onFrame = (dt) => this.frame(dt);
    this.ready = this.load();
  }

  private async load(): Promise<void> {
    try {
      const rules = await this.o.rules();
      this.baseRules = structuredClone(rules);
      this.screen.build(rules, new Asks(this).all());
      this.rules = rules;
    } catch (e) {
      console.warn("Game rules not loaded: no game.", e);
    }
  }

  worldId(): string {
    return this.o.worldId();
  }

  get tutorial() {
    return this.screen.tutorial;
  }

  build(id: string): void {
    this.hand.pickBuild(id);
  }

  get hasTool(): boolean {
    return !!this.hand.tool;
  }

  get pointer(): Point {
    const box = this.scene.camera.box();
    return { x: this.mouse.x - box.left, y: this.mouse.y - box.top };
  }

  onMode(mode: StageMode): void {
    const was = this.mode;
    this.mode = mode;
    this.screen.mode(mode, this.free);
    if (mode === "free") {
      this.session?.save();
      sound.ambient(false);
      this.gather.holding = false;
      this.hand.set(null);
    } else if (was === "free") void this.enter();
    else if (this.rules) this.screen.entered(mode, this.free);
    // from high up (satellite): only the wind is heard
    if (mode === "satellite") sound.setMachines({}), sound.setPlace({ forest: 0, water: 0, village: 0, height: 1 });
  }

  /** The choices of the next new game, applied when it starts. */
  prepare(choice: NewGameChoice): void {
    this.chosen = choice;
  }

  /** Goes to the normal games or to the free ones (the game shown is put away first). */
  setFree(free: boolean): void {
    if (free === this.free || !this.rules || !this.baseRules) return;
    this.forget();
    this.free = free;
    this.whole = null;
    Object.assign(this.rules, free ? freeRules(this.baseRules) : structuredClone(this.baseRules));
    // a build with no model could not be placed: it borrows the wood pile, in this mode only
    if (free) for (const b of this.rules.builds) if (!this.scene.models.modelOf(b)) b.building = "woodpile";
    this.screen.setFree(free);
  }

  /** Puts the game away without losing it (back to the title); the next one starts from nothing. */
  forget(): void {
    this.session?.save();
    this.session = null;
    this.soundScape.forget();
    sound.ambient(false);
    this.emptyWorld();
    this.hand.history.clear();
  }

  /** Another land is drawn under the game: the game shown is put away, and nothing of its world is kept. */
  landChanged(): void {
    this.forget();
    this.shownPlanet = HOME;
  }

  /** Closes the window on top; false when none was open. */
  closeTop(): boolean {
    if (this.controls.armed) {
      this.controls.armed = null;
      return true;
    }
    // the screen closes one thing; `closeWindow` would shut every window of the later systems at once
    return (!!this.rules && this.screen.hud.closeTop()) || this.screen.closeWindow();
  }

  newGame(): void {
    const s = this.session;
    if (!s) return;
    this.soundScape.forget();
    // the same start as a first game: the camp ground at the middle of the map, dry and with room (startSpot)
    const start = startSpot({ x: 0, y: 0 }, this.view);
    s.restart({ start, wreck: true });
    this.putPlayer(start);
    this.hand.set(null);
    this.hand.history.clear();
    this.scene.draw.clear();
    if (this.free) unlockAll(s);
    this.syncAll();
    this.screen.hud.closePanel();
    this.screen.hud.render(s.state);
    this.screen.hud.message("");
  }

  outingNow(): Outing | null {
    return this.session && this.rules ? outingNow(this.session.state, this.rules, this.view) : null;
  }

  private async enter(): Promise<void> {
    await this.ready;
    if (!this.rules || this.mode === "free") return;
    this.o.sounds?.();
    const id = this.worldId(), store = this.free ? freeStore(this.o.store) : this.o.store;
    if (this.session?.worldId !== id) {
      this.open(id, store);
      this.hand.history.clear();
    }
    const s = this.session!, look = readLook(this.o.store, id), { player } = this.scene;
    player.dress(look.species, look.suit, look.accent);
    player.goTop();
    if (s.state.player) {
      this.putPlayer(s.state.player);
    }
    this.syncAll();
    this.screen.entered(this.mode, this.free);
    this.screen.hud.render(s.state);
  }

  /** Loads the game of this world, or starts one with the choices of the player. */
  private open(id: string, store: Store): void {
    this.session?.save();
    const start = startSpot({ ...this.scene.player.pos }, this.view);
    const s = this.session = new GameSession(this.whole ??= structuredClone(this.rules!), id, store, this.view, { start, wreck: true });
    s.onEvents = (events, a) => a.who === "mayor" ? this.events(events.filter((e) => !HIS.has(e.type)), "mayor") : this.events(events);
    if (this.dry) settle(s.state, s.rules, this.dry);
    s.onTrouble = (trouble) => this.screen.trouble(trouble, s);
    this.showPlanet();
    const choice = this.chosen;
    this.chosen = null;
    if (this.free) unlockAll(s);
    else if (choice) s.dispatch({ type: "difficulty", id: choice.difficulty });
    if (choice?.calm) s.dispatch({ type: "calm", on: true });
    if (!this.free && choice?.skill) s.dispatch({ type: "skill", id: choice.skill });
  }

  /** The world being played: its rules in the menus, its land in the scene. */
  private showPlanet(): void {
    const s = this.session?.state;
    if (!s || !this.whole || !this.rules) return;
    const planet = planetOf(s);
    Object.assign(this.rules, rulesOn(this.whole, planet));
    copiedFrom(this.rules, this.whole);
    if (planet === this.shownPlanet) return;
    this.shownPlanet = planet;
    this.emptyWorld();
    this.onPlanet(this.whole.planets?.find((p) => p.id === planet) ?? null, s.seed);
    if (s.player) this.putPlayer(s.player);
    this.syncAll();
    this.screen.hud.render(s);
  }

  private emptyWorld(): void {
    this.plants.clear();
    this.hand.set(null);
    this.scene.draw.clear();
  }

  private putPlayer(place: Point): void {
    this.scene.player.spawn(place.x + this.scene.shift, place.y + this.scene.shift);
  }

  /** The player asks something of the rules. */
  act(a: Action): GameEvent[] {
    return this.session?.dispatch(a) ?? [];
  }

  /** The roads the mayor ordered. */
  private hisRoads = new Set<number>();

  private events(events: GameEvent[], who?: "mayor"): void {
    const { screen, scene } = this, rules = this.rules;
    if (!this.session || !rules) return;
    if (who) for (const e of events) if (e.type === "roadOrdered") this.hisRoads.add(e.id);
    const tell = (e: GameEvent) => saidOf(e, this.session!.state, rules).forEach((x) => screen.tell(x));
    // (what the rules refuse him is his own affair)
    if (!who) sound.events(events, rules);
    else if (scene.followed) sound.events(events.filter((e) => e.type !== "refused"), rules);
    if (events.some((e) => e.type === "launching")) sound.liftoff(scene.draw.launch.countdown, scene.draw.launch.climb);
    scene.draw.events(events, this.session.state, rules, who);
    if (events.some((e) => e.type === "travelled")) {
      screen.closeWindow();
      this.showPlanet();
    }
    for (const e of events) {
      this.plants.event(e);
      tell(e);
      if (e.type === "gain") screen.fly(e.item, this.pointer);
      if (e.type === "rankUp") this.cheerRank(e.rank);
    }
    for (const e of events) if (e.type === "outingDone") screen.flyOuting(e.item);
    for (const e of events) {
      if (e.type === "roadDone" && e.by === "player" && e.refused && !this.hisRoads.has(e.id)) screen.hud.message(`Chemin fini, ${e.refused} case(s) laissée(s) : ${e.text}`, "bad");
    }
    momentsSaid(events, this.session.state, rules).forEach((x) => screen.tell(x));
    if (events.some((e) => e.type === "placed" || e.type === "built" || e.type === "dismantled" || e.type === "moved" || e.type === "pathChanged" || e.type === "groundChanged" || e.type === "grown")) this.syncBuilt(0, true);
    // in a step of the clock the screen is drawn right after, in the same frame
    if (!this.stepping && events.some((e) => e.type !== "refused")) screen.hud.render(this.session.state);
  }

  /** A new rank is seen: the banner, the bell, and the people who gather with their lanterns. */
  private cheerRank(rank: number): void {
    const s = this.session!.state, me = this.scene.player.pos;
    const fire = s.placed.find((p) => p.built && (p.build === "campfire" || p.build === "hearth") && Math.hypot(p.x - me.x, p.y - me.y) < FIRE_NEAR);
    this.scene.draw.feast(fire ? { x: fire.x + 0.5, y: fire.y + 0.5 } : { x: me.x, y: me.y }, s.citizens.map((z) => ({ trade: citizenTrade(s, this.rules!, z), id: z.id })));
    this.screen.tell({ kind: "banner", name: RANKS[rank].name, gives: RANKS[rank].gives });
    this.screen.tell({ kind: "sound", name: "bell" });
  }
}
