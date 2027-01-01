/** One frame of a game being played: clock, aim, outing and what the scene is told. Base of PlayController. */
import { clockOf, lightHour } from "@iso-engine/game/day/clock.ts";
import { revealed } from "@iso-engine/game/land/fog.ts";
import { outingNow } from "@iso-engine/game/towns/outings.ts";
import { playerPace } from "@iso-engine/game/roads/roads.ts";
import { nameOf } from "@iso-engine/game/rules/lookup.ts";
import { buildingAt } from "@iso-engine/game/growing/parts.ts";
import type { GameState, Placed, Point, Rules, WorldView } from "@iso-engine/game/types.ts";
import { dayInfo } from "../day/dayText.ts";
import { Pacing } from "../day/speed.ts";
import { plantName } from "../messages/names.ts";
import type { GameSession } from "../games/session.ts";
import { keyName } from "../games/settings.ts";
import { sound } from "../sound/sound.ts";
import type { StageMode } from "../menus/stage.ts";
import type { Controls } from "./input/controls.ts";
import { hovered, type PlayContext } from "./context.ts";
import type { Gather } from "./tools/gather.ts";
import type { GuideSpot } from "./world/guideSpot.ts";
import type { Hand } from "./tools/hand.ts";
import type { PlantKeeper } from "./world/plants.ts";
import type { RouteHand, TownLaying } from "./tools/route.ts";
import type { Aim, GameScene } from "./world/scene.ts";
import type { PlayScreen } from "./screen/screen.ts";
import type { SoundScape } from "./world/soundScape.ts";
import { siteText, type Tips } from "./screen/tips.ts";
import { turns } from "./screen/turns.ts";

const SYNC_EVERY = 0.25;

export abstract class PlayLoop implements PlayContext {
  abstract readonly scene: GameScene;
  abstract readonly screen: PlayScreen;
  abstract readonly view: WorldView;
  abstract readonly route: RouteHand;
  abstract readonly laying: TownLaying;
  abstract readonly rules: Rules | null;
  abstract readonly session: GameSession | null;
  abstract readonly pointer: Point;
  abstract readonly hand: Hand;
  abstract readonly gather: Gather;
  abstract readonly guide: GuideSpot;
  abstract readonly controls: Controls;
  /** The "Tout débloqué" mode (freePlay.ts). */
  free = false;
  aim: Aim = { plant: null, tile: null, point: null, far: false };
  mouse = { x: 0, y: 0, inside: false };
  protected mode: StageMode = "free";
  protected abstract tips: Tips;
  protected abstract plants: PlantKeeper;
  protected abstract soundScape: SoundScape;
  private pacing = new Pacing();
  private syncIn = 0;

  protected me(): Point {
    const { pos } = this.scene.player, k = this.scene.shift;
    return { x: pos.x - k, y: pos.y - k };
  }

  /** Everything is compared with the state now. */
  syncAll(): void {
    if (!this.session) return;
    this.plants.syncTaken(this.session.state);
    this.syncBuilt(0, true);
  }

  syncBuilt(dt: number, now = false): void {
    const s = this.session?.state;
    if (!s || !this.rules) return;
    this.syncIn += dt;
    if (!now && (this.syncIn < SYNC_EVERY || !turns.may("sync"))) return;
    this.syncIn = 0;
    this.scene.draw.sync(s, this.rules);
    this.plants.syncCovered(s);
  }

  protected frame(dt: number): void {
    const s = this.session, { rules, scene, screen } = this, playing = this.mode === "player";
    turns.frame();
    if (s && rules) {
      const k = clockOf(s.state.time, rules.settings, s.state.clockStart);
      scene.mood.clock(lightHour(k.hour, k.rise, k.set), k.season + k.seasonT);
    }
    scene.draw.frame(dt);
    if (s && rules) screen.detail(dt, this.controls.details, s.state, rules, (p) => this.overBuilding(p), scene.camera.pinned);
    if (s && rules && playing) this.play(dt, s, rules);
  }

  /** The clock moves the game on: what it tells is not the player's doing. */
  protected stepping = false;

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

  private play(dt: number, s: GameSession, rules: Rules): void {
    const { scene, screen } = this, me = this.me();
    s.move(me.x, me.y, dt);
    scene.player.pace = playerPace(s.state, rules, Math.floor(me.x), Math.floor(me.y));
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
    const at = scene.followed, ear = at ? { x: at.x - scene.shift, y: at.y - scene.shift } : me;
    this.soundScape.update(dt, s.state, rules, ear, scene.player.top ? 0.4 : 0);
    sound.ambient(true);
    this.soundScape.village(dt, s.state, rules, ear);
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

  private overBuilding(p: Placed): (Point & { size?: number }) | null {
    const { camera, shift } = this.scene, mid = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length + 0.5 + shift, box = camera.box();
    const body = camera.bodyOf?.(p);
    if (body) return { x: box.left + body.x, y: box.top + body.y, size: body.size };
    const at = camera.screenOf({ x: mid(p.cells.map((c) => c.x)), y: mid(p.cells.map((c) => c.y)) }, 1.2);
    return at.behind ? null : { x: box.left + at.x, y: box.top + at.y };
  }
}
