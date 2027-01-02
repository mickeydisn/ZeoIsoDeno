/**
 * `GameScene` for iso: the page keeps land, player and camera and sends the drawing to the worker.
 * A place of the rules is drawn in the middle of its tile (`shift` 0.5).
 */
import { SceneBase, type SceneIsoParts, type SceneView } from "./sceneBase.ts";
import { toLand } from "../../../../../../libs/engine/iso/view.ts";
import { tileKey } from "../../../../../../libs/engine/game/roads/graph.ts";
import type { Citizen, GameEvent, GameState, Point, Rules } from "../../../../../../libs/engine/game/types.ts";
import { weatherAt } from "../../../../../../libs/engine/game/day/weather.ts";
import type { Aim, GameScene, SceneDrawing, SceneMood } from "../../../../../../libs/web/gameUi/play/world/scene.ts";
import { turns } from "../../../../../../libs/web/gameUi/play/screen/turns.ts";
import { beastsOf } from "../../../../../../libs/web/gameUi/play/world/beasts.ts";
import { flowsNow } from "../../../../../../libs/web/gameUi/messages/flowsNow.ts";
import { CLIMB } from "../launch/timeline.ts";
import type { LandIso } from "../land/landIso.ts";
import { aimThings, ringOf } from "../hand/aim.ts";
import { boxOf, brushThings, type Earth, routeThings, squareThings, zoneThings } from "../hand/marks.ts";
import { nightAt } from "./night.ts";
import { skyHour } from "./skyChoice.ts";
import { lifted } from "../network/climb.ts";
import { withRoute } from "../hand/paths.ts";
import { aimAt, pieceUnder } from "../hand/pointing.ts";
import { onTrip } from "../../../../../../libs/engine/game/trade/routes.ts";
import { smokeThings } from "../people/folk.ts";
import { clockOf } from "../../../../../../libs/engine/game/day/clock.ts";
import { buildingThings, leftThings } from "../things/stateThings.ts";
import { WALK_STEP } from "../things/townThings.ts";
import { keyName } from "../../../../../../libs/web/gameUi/games/settings.ts";
import { deckView } from "../network/decks.ts";
import type { MonoState } from "../network/mono.ts";
import { MONO_PICTURES } from "../../../../../../libs/engine/registry/monoLabels.ts";
import { mapTurn } from "../../../../../../libs/web/gameUi/map/followMath.ts";
import type { BrushShown } from "../hand/groundHand.ts";
import { type TileLevel } from "../land/landEdits.ts";
import { xy } from "../network/geo.ts";
import { AREA, AREAS, explored, lampLights, quarterPool } from "./sceneAir.ts";
import { Sparks } from "./sparks.ts";
import { reducedMotion } from "../../../../../../libs/web/gameUi/launch/endScreen.ts";

const LEFT_REACH = 40;
const SLOW = 0.5;

export type { SceneIsoParts, SceneView };

export class SceneIso extends SceneBase implements GameScene {
  private sparks = new Sparks(this.effects);

  /** The view turns by quarter turns round its middle, the player: the world itself does not move. */
  turnView(step: number): void {
    const turn = (this.walk.turn + step + 4) % 4;
    this.walk.turn = deckView.turn = mapTurn.turn = turn;
    this.parts.view.camera.turnTo(turn);
  }

  /** Another land is drawn: what was asked of the old one is forgotten (the worker forgets it too). */
  newLand(land: LandIso): void {
    this.villages.clear();
    this.growings.clear(true);
    this.parts.land = land;
    this.edits.reset();
    this.landSync.reset();
    this.flag.drop();
    this.walk.ground = { level: land.groundAt, wet: this.underfoot.wet, solids: (x, y) => this.underfoot.solids(x, y) };
  }

  /** One picture: the player walks, the controller works, then what changed is sent and the camera moves. */
  step(dt: number, paused = false, now = performance.now()): void {
    const { view } = this.parts;
    if (!paused) {
      if (this.mode === "player") this.body.move(dt);
      this.onFrame(dt);
      // sparks on the live wires: not in a stopped game, not with the effects off
      if (this.net.wires.live.size && this.tellHour && this.speed() > 0 && !reducedMotion()) this.sparks.step(dt, this.net.wires.spans, this.net.wires.live, this.middle);
      this.list.set("effects", this.effects.step(dt));
    }
    this.list.set("player", this.mode === "free" ? [] : [this.body.sprite()]);
    const shown = this.trainsShown(), lines = this.trainLines.update(shown ? (this.state() as MonoState | null)?.mono : undefined, shown);
    for (const [owner, things] of Object.entries(lines)) this.list.set(owner, things);
    const change = this.list.flush(), mood = JSON.stringify(this.shown);
    if (change || this.goods || mood !== this.sentMood) view.change({ ...change, ...(mood !== this.sentMood ? { mood: this.shown } : {}), ...(this.goods ? { items: this.goods } : {}) });
    this.sentMood = mood, this.goods = null;
    if (this.landSync.coatChanges.length) {
      view.changeLand({ coat: this.landSync.coatChanges });
      this.landSync.coatChanges = [];
    }
    const { hide, show, level } = this.edits.changed;
    if (hide.length || show.length || level.length) {
      view.changeLand({ ...(hide.length ? { hide } : {}), ...(show.length ? { show } : {}), ...(level.length ? { level } : {}) });
      this.edits.changed = { hide: [], show: [], level: [] };
    }
    // (the player who walks is looked at again)
    if (this.following && (!this.mayorSeen || this.walk.moving)) this.follow(false);
    this.fly(dt);
    view.player = this.mode === "free" ? undefined : this.following ? "mayor" : "player";
    view.update(dt, now);
    for (const work of this.works.splice(0)) work();
  }

  /** How much a bridge raises who is there. */
  deckAt(x: number, y: number): number {
    return this.underfoot.deck(x, y);
  }

  /** The page moves something itself, step by step: it must step often. */
  get lively(): boolean {
    return this.effects.playing || this.body.working || this.mayorDrive.walk.body.walking;
  }

  act(name: string, seconds: number, at?: Point): void {
    this.body.act(name, seconds, at);
  }

  readonly draw: SceneDrawing = {
    frame: () => {},
    sync: (s, rules) => this.landSync.sync(s, rules, this.busy),
    update: (dt, s, rules, me) => this.update(dt, s, rules, me),
    events: (events, s, rules, who) => this.events(events, s, rules, who),
    clear: () => {
      this.list.clear();
      this.effects.clear();
      this.people.clear();
      this.mayor.clear();
      this.mayorDrive.clear();
      this.towns.clear();
      this.townWait = 0;
      const gone = [...this.villages.clear() ?? [], ...this.growings.clear() ?? []];
      this.landSync.villageLights = [];
      if (gone.length) this.parts.view.changeLand({ things: gone });
      this.beasts.clear();
      for (const owner of [...this.edits.flats.keys()]) this.setLevels(owner, []);
      this.net = this.newNetwork();
      this.goods = { labels: [], at: new Float32Array(0) };
      this.slow = 0;
    },
    forgetPlants: () => {
      for (const key of this.edits.hidden) this.edits.show(...xy(key));
    },
    shake: (x, y) => this.edits.sway(x, y),
    hide: (x, y, now) => {
      const p = now ? null : this.parts.land.plantAt(x, y);
      if (p) this.effects.fall(x, y, this.edits.pictureOf(p));
      this.edits.hide(x, y);
      this.slow = 0;
    },
    grow: (x, y) => {
      if (this.edits.hidden.has(tileKey(x, y))) this.edits.show(x, y);
      this.slow = 0;
    },
    // no plant leans over what is built: a tile round it is cleared
    covered: (s) => [...s.placed.flatMap((p) => ringOf(p.cells)), ...(this.rules ? this.towns.covered(s, this.rules) : [])],
    streets: () => [],
    aim: (aim, tool) => {
      this.tool = tool;
      this.list.set("aim", aimThings(aim));
    },
    ghost: (model: string | null, cells: Point[] = [], r = 0, ok = false, earth?: Earth) => this.growDraw.ghost(model, cells, r, ok, earth),
    quarter: (q, at) => this.list.set("quarter", q && at ? [{ kind: "mark", id: "quarter", shape: "text", x: at.x, y: at.y, w: 1, h: 1, up: 90, text: q }] : []),
    kindZones: true,
    lightLinks: true,
    zone: (zone) => this.list.set("zone", zoneThings(zone)),
    squares: (cells, color) => this.list.set("squares", squareThings(cells, color)),
    route: (route) => {
      this.list.set("route", routeThings(route));
      this.route = route;
      // the banks of a bridge in hand are shown raised
      this.setLevels("route", route?.levels ?? []);
    },
    outing: (o, me, dt) => {
      const done = this.outing.update(o, me, dt);
      this.list.set("outing", this.outing.things);
      return { done, held: this.outing.held };
    },
    feast: (at) => this.effects.puff("star", Math.floor(at.x), Math.floor(at.y), 2),
    launch: ((seconds: () => number) => ({ get countdown() {
      return seconds();
    }, climb: CLIMB }))(() => this.rules?.launch?.seconds ?? 0),
  };

  /** The brush of a ground tool under the mouse. */
  brush(b: BrushShown | null): void {
    this.list.set("brush", brushThings(b));
  }

  private update(dt: number, s: GameState, rules: Rules, me: Point): void {
    const away = onTrip(s), now = this.now(), huts = s.placed.filter((p) => p.built && !p.grow?.grown.length && rules.builds.find((b) => b.id === p.build)?.houses).map((p) => boxOf(p.cells));
    const inside = (z: Citizen) => away.has(z.id) || huts.some((h) => z.x + 0.5 > h.x + 0.3 && z.x + 0.5 < h.x + h.w - 0.3 && z.y + 0.5 > h.y + 0.3 && z.y + 0.5 < h.y + h.h - 0.3);
    this.rules = rules;
    if (this.villages.update(s, rules, me)) this.landSync.sync(s, rules, this.busy);
    this.growDraw.draw(s, rules, dt, this.middle);
    this.list.set("villages", this.villages.marks({ x: me.x + 0.5, y: me.y + 0.5 }, keyName("recolter")));
    this.list.set("people", this.people.things(s, rules, now, inside, (x, y) => this.underfoot.deck(x, y), (p) => this.growings.walkable(p)));
    this.list.set("traders", this.traders.things(s, rules, now, [me, this.middle], (x, y) => this.underfoot.deck(x, y), this.gradedLand.view));
    this.list.set("tradeways", this.traders.paths(s, rules, this.tradeOf(), this.gradedLand.view));
    this.mayorDrive.walk.body.turn = this.parts.view.camera.view.turn ?? 0;
    this.mayorDrive.step(s, rules, this.gradedLand, this.speed());
    this.list.set("mayor", this.mayor.things(s, this.mayorDrive.walk.body, now, (p) => this.underfoot.deck(p.x, p.y), (p) => this.parts.view.groundAt(p.x, p.y) + this.underfoot.deck(p.x, p.y)));
    if ((this.townWait -= dt) <= 0) {
      const { camera, window } = this.parts.view, middle = this.under ?? toLand(camera.view, window, window.w / 2, window.h / 2, this.parts.land.levelAt(Math.floor(me.x), Math.floor(me.y)));
      this.townWait = WALK_STEP;
      this.middle = middle;
      this.list.set("towns", this.towns.things(s, rules, [me, middle], now / 1000));
    }
    this.list.set("beasts", this.beasts.things(beastsOf(s, rules), me, now, (id) => this.people.wayOf(id, now)).map((b) => lifted(b, (x, y) => this.underfoot.deck(x, y))));
    const speed = this.speed();
    this.gameNow += dt * 1000 * speed;
    this.network(s, rules, speed);
    if ((this.slow -= dt) > 0 || !turns.may("slow")) return;
    this.slow = SLOW;
    this.landSync.waterside(s, this.middle);
    // at work: nothing stops it, and a workshop has a batch going (as the 3D)
    this.busy = new Set(flowsNow(s, rules).buildings.filter((b) => b.status === "ok" && (!b.workshop || b.workshop.progress > 0)).map((b) => b.id));
    this.totem.look(s, rules);
    this.list.set("buildings", buildingThings(s, rules, this.busy));
    this.list.set("left", leftThings(s, rules, me, LEFT_REACH, (x, y) => this.parts.land.plantAt(x, y, true)));
    const lights = lampLights(s, rules);
    const w = rules.weather && s.age >= (rules.settings.weatherFrom ?? Infinity) ? weatherAt(s.seed, s.time, rules, s.clockStart) : { kind: "clear", power: 0 };
    const of = (kind: string) => w.kind === kind ? w.power : 0;
    lights.push(...this.landSync.villageLights, ...this.growings.lights((id) => quarterPool(s, rules, id)));
    this.shown = { ...this.shown, lights, rain: this.storm ? 1 : of("rain"), snow: of("snow"), fog: of("fog"), season: clockOf(s.time, rules.settings, s.clockStart).season };
    this.list.set("smoke", smokeThings(s, rules));
  }

  private events(events: GameEvent[], s: GameState, rules: Rules, who?: "mayor"): void {
    for (const e of events) {
      if (e.type === "growReady") {
        const game = s.seed, seen = this.choice.reply(e.id, e.ask);
        // what the player was shown is what is done
        if (seen) {
          queueMicrotask(() => this.state()?.seed === game && this.grown(e.id, seen));
          continue;
        }
        // every tick makes a new state: the game is told by its seed; the rules refuse an answer nobody waits for
        this.growOff(e.ask, (answer) => this.state()?.seed === game && this.grown(e.id, answer));
      }
      if (e.type === "roadFlat") this.effects.puff("dust", e.x, e.y);
      if (e.type === "growFailed") this.growFailed(e.id, e.units);
      if (e.type === "growCutFailed") this.cutFailed(e.id, e.code, e.vars), this.choice.clear();
      if (e.type === "grown" && e.refunded.length) this.growRefunded(e.id, e.refunded);
      // the rocket left: the pad is drawn without it at once
      if (e.type === "launched") this.slow = 0;
      if (e.type === "gesture") who ? this.body.bits(e) : this.body.gathers(e, s, rules);
    }
  }

  private monoAsked = false;

  private network(s: GameState, rules: Rules, speed: number): void {
    // the sheets of the monorail, only once a game has one
    if (((s as MonoState).mono || this.station.waiting) && !this.monoAsked) this.monoAsked = true, this.parts.view.preload?.(MONO_PICTURES);
    const { groups, items } = this.net.update(withRoute(s, this.route), rules, this.gameNow, speed, this.now());
    for (const [owner, things] of Object.entries(groups)) this.list.set(owner, things);
    if (items) this.goods = items;
  }

  setLevels(owner: string, tiles: TileLevel[]): void {
    this.edits.setLevels(owner, tiles);
  }

  readonly mood: SceneMood = {
    clock: (hour) => {
      this.hourNow = hour;
      const lit = skyHour(this.sky, hour);
      this.shown = { ...this.shown, night: Math.round(nightAt(lit) * 50) / 50, ...(this.tellHour ? { hour: Math.round(lit * 20) / 20 } : { hour: undefined }),
        // without the effects no hour is told: the pink of a forced dusk is a veil
        dusk: this.sky === "dusk" && !this.tellHour ? { color: "#ff8a70", strength: 0.5 } : undefined };
    },
    night: (hour) => nightAt(hour),
    storm: (on) => void (this.storm = on),
    fog: (key, seen) => this.explore(key, seen),
  };

  /** The areas known round the player: asked again when one is found or when he goes into another. */
  private explore(key: string, seen: (x: number, y: number) => boolean): void {
    const pos = this.eye, cx = Math.floor(pos.x / AREA) - AREAS, cy = Math.floor(pos.y / AREA) - AREAS;
    if (this.fogKey === (this.fogKey = `${key} ${cx},${cy}`)) return;
    this.shown = { ...this.shown, explored: explored(cx, cy, seen) };
  }

  pieceAt(id: number, x: number, y: number): Point | null {
    return pieceUnder(this.parts.view, this.parts.box(), this.growings.tiles(id), x, y);
  }

  tileAt(x: number, y: number): Point | null {
    const box = this.parts.box();
    return this.parts.view.tileUnder(x - box.left, y - box.top);
  }

  protected pick(mouse: { x: number; y: number; inside: boolean }, me: Point, reach: number, walls: boolean): Aim {
    const { view, land } = this.parts;
    return aimAt({
      view,
      land,
      box: this.parts.box(),
      tool: this.tool,
      state: () => this.state(),
      quarters: this.rules && this.state() ? this.quarters.update(this.state()!, this.rules) : null,
      drawn: (id) => this.growings.tiles(id),
      prey: this.beasts.prey,
      screenOf: (at) => this.camera.screenOf(at),
    }, mouse, me, reach, walls);
  }
}
