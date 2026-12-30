/**
 * The game played in a world, 2D or 3D: it joins the rules (session.ts), the drawing (scene.ts) and the screen
 * (screen.ts), and knows none of them closely, so a whole game is played in a test without any picture.
 *
 * - Walking in starts (or loads) the game of this world and puts the camera above the player.
 * - Each frame: the clock ticks, the player's place is sent, what is under the mouse is found and lit, the hand works.
 * - The rules' events draw the rest: a plant sways and goes, a message shows.
 *
 * Its parts: controls.ts and commands.ts (buttons and keys), asks.ts (what the screen asks), hand.ts (the tool in hand),
 * gather.ts (the held click), plants.ts (plants hidden), tips.ts (tooltips), guideSpot.ts (where the tutorial points),
 * messages.ts (events to words), soundScape.ts (what is heard).
 */
import { clockOf, lightHour } from "@iso-engine/game/day/clock.ts";
import { revealed } from "@iso-engine/game/land/fog.ts";
import { type Outing, outingNow } from "@iso-engine/game/towns/outings.ts";
import { settle } from "@iso-engine/game/goals/parts.ts";
import { copiedFrom, HOME, planetOf, rulesOn } from "@iso-engine/game/land/planets.ts";
import { paceAt } from "@iso-engine/game/roads/roads.ts";
import { nameOf } from "@iso-engine/game/rules/lookup.ts";
import { startSpot } from "@iso-engine/game/land/startSpot.ts";
import { citizenTrade } from "@iso-engine/game/people/trades.ts";
import { RANKS } from "@iso-engine/game/towns/cityRules.ts";
import type { Action, GameEvent, GameState, Placed, Point, Rules, WorldView } from "@iso-engine/game/types.ts";
import type { PlanetDef } from "@iso-engine/game/types/world.ts";
import { dayInfo } from "../day/dayText.ts";
import { Pacing } from "../day/speed.ts";
import { freeRules, freeStore, unlockAll } from "../games/freePlay.ts";
import { plantName } from "../messages/names.ts";
import { GameSession, type Store } from "../games/session.ts";
import { keyName } from "../games/settings.ts";
import { sound } from "../sound/sound.ts";
import type { GameHost, GameLands, StageMode } from "../menus/stage.ts";
import { readLook } from "../start/heroLook.ts";
import type { NewGameChoice } from "../start/newGameScreen.ts";
import { Asks } from "./input/asks.ts";
import { Controls } from "./input/controls.ts";
import { buildingAt } from "@iso-engine/game/growing/parts.ts";
import { hovered, type PlayContext } from "./context.ts";
import { Gather } from "./tools/gather.ts";
import { GuideSpot } from "./world/guideSpot.ts";
import { Hand } from "./tools/hand.ts";
import { momentsSaid, saidOf } from "./screen/messages.ts";
import { PlantKeeper } from "./world/plants.ts";
import type { RouteHand, TownLaying } from "./tools/route.ts";
import type { Aim, GameScene } from "./world/scene.ts";
import type { PlayScreen } from "./screen/screen.ts";
import { SoundScape } from "./world/soundScape.ts";
import { siteText, Tips } from "./screen/tips.ts";
import { turns } from "./screen/turns.ts";
import { worldViewOf } from "./world/worldView.ts";

/** The buildings are compared with the state this often (seconds). */
const SYNC_EVERY = 0.25;
/** Tiles round the player where the village's fire is looked for, for a feast. */
const FIRE_NEAR = 14;

/** What a page gives to play a game. */
export interface PlayOptions {
  scene: GameScene;
  screen: PlayScreen;
  /** Where the games are kept: each game page has its own. */
  store: Store;
  /** The name of the world drawn: `<map>-<land code>`. One game for each. */
  worldId: () => string;
  /** Reads the rules (loadPlay.ts). */
  rules: () => Promise<Rules>;
  /** The path tool (routeTool.ts). */
  route: RouteHand;
  laying: TownLaying;
  /** Called when a game is entered: reads the sounds, past the title screen (loadPlay.ts). */
  sounds?: () => void;
  /** The bodies offered in "Nouvelle partie", and their pictures. */
  bodies?: { id: string; name: string }[];
  portrait?: (look: NewGameChoice["look"]) => string | null;
  /** A page with a path bar: the path key opens and closes it. */
  pathKey?: () => void;
}

export class PlayController implements PlayContext, GameHost {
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
  /** The rules are read and the screen is made. */
  readonly ready: Promise<void>;
  session: GameSession | null = null;
  /** The rules of the world being played: what the screen shows. */
  rules: Rules | null = null;
  /** The "Tout débloqué" mode (freePlay.ts). */
  free = false;
  aim: Aim = { plant: null, tile: null, point: null, far: false };
  /** The mouse in the window, and whether it is over the world (input.ts). */
  mouse = { x: 0, y: 0, inside: false };

  /** Given by the page: the lands of the games. */
  lands?: GameLands;
  /** Given by the page: the dry ground nearest to a point of the map of this game. */
  dry?: (at: Point) => Point;
  /** Given by the page: draws the land of a world (null: the first one). */
  onPlanet: (planet: PlanetDef | null, seed: number) => void = () => {};

  /** The rules as read from the file, and those of every world (`rules` keeps what one world has). */
  private baseRules: Rules | null = null;
  private whole: Rules | null = null;
  private mode: StageMode = "free";
  private shownPlanet: string = HOME;
  private chosen: NewGameChoice | null = null;
  private tips: Tips;
  private plants: PlantKeeper;
  private soundScape: SoundScape;
  private pacing = new Pacing();
  private syncIn = 0;

  constructor(private o: PlayOptions) {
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
    this.route.onLaid = (line) => this.hand.history.record({ kind: line.filled ? "taken" : "made", pieces: [], line });
    o.scene.watch(() => this.session?.state ?? null);
    o.scene.onFrame = (dt) => this.frame(dt);
    this.ready = this.load();
  }

  /** Reads the rules and makes the screen; without them there is no game (the free view still works). */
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

  // ---------- for the page and the menus ----------

  worldId(): string {
    return this.o.worldId();
  }

  get tutorial() {
    return this.screen.tutorial;
  }

  /** A tool (build, path) is in hand. */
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

  /** The scene changed mode: entering on foot starts the game, leaving puts it away. */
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
    // the same object, so that the screen's parts that hold it see the new values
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
    return this.screen.closeWindow() || (!!this.rules && this.screen.hud.closeTop());
  }

  newGame(): void {
    const s = this.session;
    if (!s) return;
    this.soundScape.forget();
    s.restart({ start: this.me(), wreck: true });
    this.hand.set(null);
    this.hand.history.clear();
    this.scene.draw.clear();
    if (this.free) unlockAll(s);
    this.syncAll();
    this.screen.hud.closePanel();
    this.screen.hud.render(s.state);
    this.screen.hud.message("");
  }

  /** The outing of the moment. */
  outingNow(): Outing | null {
    return this.session && this.rules ? outingNow(this.session.state, this.rules, this.view) : null;
  }

  // ---------- the game of a world ----------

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
    // the camera of the game, and the player where the game left it
    player.goTop();
    if (s.state.player) {
      // aboard: the boat first, or the player would be put ashore
      player.sail(s.state);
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
    s.onEvents = (events) => this.events(events);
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

  /** Nothing of the game stays drawn. */
  private emptyWorld(): void {
    this.plants.clear();
    this.hand.set(null);
    this.scene.draw.clear();
  }

  /** The player's place in the rules. */
  private me(): Point {
    const { pos } = this.scene.player, k = this.scene.shift;
    return { x: pos.x - k, y: pos.y - k };
  }

  private putPlayer(place: Point): void {
    this.scene.player.spawn(place.x + this.scene.shift, place.y + this.scene.shift);
  }

  // ---------- what the player asks ----------

  /** The player asks something of the rules. */
  act(a: Action): GameEvent[] {
    return this.session?.dispatch(a) ?? [];
  }

  // ---------- what the rules answer ----------

  private events(events: GameEvent[]): void {
    const { screen, scene } = this, rules = this.rules;
    if (!this.session || !rules) return;
    const isLink = (e: GameEvent) => e.type === "linkCut" || e.type === "linkOpen";
    const tell = (e: GameEvent) => saidOf(e, this.session!.state, rules).forEach((x) => screen.tell(x));
    sound.events(events, rules);
    events.filter(isLink).forEach(tell);
    if (events.some((e) => e.type === "launching")) sound.liftoff(scene.draw.launch.countdown, scene.draw.launch.climb);
    scene.draw.events(events, this.session.state, rules);
    if (events.some((e) => e.type === "travelled")) {
      screen.closeWindow();
      this.showPlanet();
    }
    for (const e of events) {
      this.plants.event(e);
      if (!isLink(e)) tell(e);
      if (e.type === "gain") screen.fly(e.item, this.pointer);
      if (e.type === "rankUp") this.cheerRank(e.rank);
    }
    for (const e of events) if (e.type === "outingDone") screen.flyOuting(e.item);
    for (const e of events) {
      if (e.type === "roadDone" && e.by === "player" && e.refused) screen.hud.message(`Chemin fini, ${e.refused} case(s) laissée(s) : ${e.text}`, "bad");
    }
    momentsSaid(events, this.session.state, rules).forEach((x) => screen.tell(x));
    if (events.some((e) => e.type === "placed" || e.type === "built" || e.type === "dismantled" || e.type === "moved" || e.type === "pathChanged" || e.type === "canalChanged" || e.type === "groundChanged" || e.type === "grown")) this.syncBuilt(0, true);
    // in a step of the clock the screen is drawn right after, in the same frame
    if (!this.stepping && events.some((e) => e.type !== "refused")) screen.hud.render(this.session.state);
  }

  /** A new rank is seen: the banner, the bell, and the people who gather with their lanterns. */
  private cheerRank(rank: number): void {
    const s = this.session!.state, me = this.scene.player.pos;
    // around the fire of the village when it is near, else around the player
    const fire = s.placed.find((p) => p.built && (p.build === "campfire" || p.build === "hearth") && Math.hypot(p.x - me.x, p.y - me.y) < FIRE_NEAR);
    this.scene.draw.feast(fire ? { x: fire.x + 0.5, y: fire.y + 0.5 } : { x: me.x, y: me.y }, s.citizens.map((z) => ({ trade: citizenTrade(s, this.rules!, z), id: z.id })));
    this.screen.tell({ kind: "banner", name: RANKS[rank].name, gives: RANKS[rank].gives });
    this.screen.tell({ kind: "sound", name: "bell" });
  }

  // ---------- each frame ----------

  /** Everything is compared with the state now. */
  syncAll(): void {
    if (!this.session) return;
    this.plants.syncTaken(this.session.state);
    this.syncBuilt(0, true);
  }

  /** Draws what the state holds; the small plants under buildings and paths are hidden. */
  syncBuilt(dt: number, now = false): void {
    const s = this.session?.state;
    if (!s || !this.rules) return;
    this.syncIn += dt;
    if (!now && (this.syncIn < SYNC_EVERY || !turns.may("sync"))) return;
    this.syncIn = 0;
    this.scene.draw.sync(s, this.rules);
    this.plants.syncCovered(s);
  }

  private frame(dt: number): void {
    const s = this.session, { rules, scene, screen } = this, playing = this.mode === "player";
    turns.frame();
    if (s && rules) {
      const k = clockOf(s.state.time, rules.settings, s.state.clockStart);
      scene.mood.clock(lightHour(k.hour, k.rise, k.set), k.season + k.seasonT);
    }
    scene.draw.frame(dt);
    if (s && rules) screen.detail(dt, this.controls.details, s.state, rules, (p) => this.overBuilding(p), scene.camera.pinned);
    scene.player.sail(s && playing ? s.state : null);
    if (s && rules && playing) this.play(dt, s, rules);
  }

  /** The clock moves the game on: what it tells is not the player's doing. */
  private stepping = false;

  /** Seconds the clock was put off by. */
  private owed = 0;
  /** The game goes on by `dt` seconds of the page. True: a step was played, a long work. */
  private clock(dt: number, s: GameSession): boolean {
    const before = s.state, { speed } = this.screen;
    this.stepping = true;
    try {
      this.pacing.play(dt, speed, (step) => s.update(step, step / speed));
    } finally {
      this.stepping = false;
    }
    return s.state !== before;
  }

  /** One frame of a game played. */
  private play(dt: number, s: GameSession, rules: Rules): void {
    const { scene, screen } = this, me = this.me();
    s.move(me.x, me.y, dt);
    scene.player.pace = paceAt(s.state, rules, Math.floor(me.x), Math.floor(me.y));
    if (scene.later) scene.later(() => {
      this.owed += dt;
      // not in a frame that was long already
      if (!turns.may("clock")) return;
      if (this.clock(this.owed, s)) turns.ended();
      this.owed = 0;
    });
    else if (this.clock(dt, s)) turns.took();
    screen.frame({ dt, state: s.state, rules, free: this.free });
    scene.mood.fog(`${s.state.world.id}:${s.state.age}:${Object.keys(s.state.seen_areas ?? {}).length}`, (x, y) => revealed(this.session!.state, this.rules!, x, y));
    const { weather } = dayInfo(s.state, rules);
    sound.setWeather(weather?.kind ?? "clear", weather?.power);
    this.soundScape.update(dt, s.state, rules, me, scene.player.top ? 0.4 : 0);
    sound.ambient(true);
    this.soundScape.village(dt, s.state, rules, me);
    this.syncBuilt(dt);
    this.plants.go();
    scene.draw.update(dt, s.state, rules, me);
    this.gather.build(dt, s);
    this.point(dt, s, rules, me);
    this.openLeaves(s.state, rules);
    if (this.free) return;
    this.goOut(dt, s, rules, me);
    screen.teach(s.state, this.hand.held(), (g) => this.guide.of(g, s.state, rules, this.view));
  }

  /** What is under the mouse, the hand that works on it, and what is said of it. */
  private point(dt: number, s: GameSession, rules: Rules, me: Point): void {
    const { scene, hand, gather, tips } = this, { hud } = this.screen, { top } = scene.player;
    this.pick(s.state, rules, me);
    const { tool } = hand, over = tool || !top ? null : hovered(this);
    if (tool || over) this.aim.plant = null; // the mouse is busy with something else
    scene.draw.aim(this.aim, !!tool);
    gather.harvest(dt, rules, s);
    gather.help(dt, s, rules);
    if (!over && tool?.kind !== "build") tips.showReach(s.state, rules, null, []);
    const { plant } = this.aim;
    if (hand.tool) hand.update(rules, s);
    else if (over) tips.building(this.aim.tile && buildingAt(s.state, this.aim.tile.x, this.aim.tile.y) || over, rules, s, hud, dt);
    else tips.plant(dt, rules, s, hud, top);
    const site = over || hand.tool ? null : gather.site();
    if (site && !plant) hud.prompt(siteText(rules, site, s.state));
    else if (!over && !hand.tool && !top && plant) hud.prompt(`${plantName(rules, plant.sheet, plant.label)} · ${keyName("recolter")}`);
    else hud.prompt("");
  }

  private pick(s: GameState, rules: Rules, me: Point): void {
    this.aim = this.scene.camera.pick(this.mouse, me, this.reach(s, rules), this.hand.tool?.kind === "path");
  }

  /** Aims again between two frames: a press is on what is under the mouse now, not on what the last frame saw. */
  aimNow(): void {
    if (this.session && this.rules) this.pick(this.session.state, this.rules, this.me());
  }

  /** How far the player harvests, with the longest of its tools. */
  private reach(s: GameState, rules: Rules): number {
    return rules.settings.harvestReach + Math.max(0, ...rules.items.map((i) => s.tools.includes(i.id) && i.use?.family !== "hammer" ? i.use?.reach ?? 0 : 0));
  }

  /** The leaves open in front of the player, and of the building in hand; without a tool, of the wreck: no crown hides the capsule. */
  private openLeaves(s: GameState, rules: Rules): void {
    const hand = this.hand.tool ? this.aim.point : null;
    const wreck = hand ? undefined : s.placed.find((p) => rules.builds.find((b) => b.id === p.build)?.salvage);
    this.scene.camera.open(hand, wreck ? { x: wreck.x + 1, y: wreck.y + 1 } : null);
  }

  /** The outing of the moment: its thing in the world, its mark, and its steps done on the spot. */
  private goOut(dt: number, s: GameSession, rules: Rules, me: Point): void {
    const { scene, screen } = this, o = screen.learning ? null : outingNow(s.state, rules, this.view), k = scene.shift + 0.5;
    // the storm: wind, rain and a dark sky until the stock is covered
    const storm = o?.kind === "storm";
    scene.mood.storm(storm);
    if (storm) sound.setWeather("rain", 1);
    const { done, held } = scene.draw.outing(o, me, dt);
    const spot = o && this.guide.screen({ x: o.at.x + k, y: o.at.y + k }, 1.6);
    if (o && done) s.dispatch({ type: "search", n: o.n });
    screen.outing(o, spot, held, o ? nameOf(rules, o.reward.id) : "");
  }

  /** Where a building's icon goes in the window (the detail view): in its body, else just over it. */
  private overBuilding(p: Placed): (Point & { size?: number }) | null {
    const { camera, shift } = this.scene, mid = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length + 0.5 + shift, box = camera.box();
    const body = camera.bodyOf?.(p);
    if (body) return { x: box.left + body.x, y: box.top + body.y, size: body.size };
    const at = camera.screenOf({ x: mid(p.cells.map((c) => c.x)), y: mid(p.cells.map((c) => c.y)) }, 1.2);
    return at.behind ? null : { x: box.left + at.x, y: box.top + at.y };
  }
}
