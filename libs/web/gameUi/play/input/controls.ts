/** What a button or a key of the player does to the world. input.ts sends them from the page; a test calls them. */
import { count } from "@iso-engine/game/goods/inventory.ts";
import { loadMode, nextMode, savedMode } from "@iso-engine/game/goods/shownResources.ts";
import type { Placed, Point } from "@iso-engine/game/types.ts";
import { hasExtras, padGoods } from "../../build/buildingExtras.ts";
import { hasWindow } from "../../windows/machine.ts";
import { destination, fillMoves, setMapUnder } from "../../windows/moveGoods.ts";
import { gameStore } from "../../games/packedStore.ts";
import { actionOf, DETAIL_KEYS, detailMode, FIXED_KEYS, type KeyPress, liveKeys } from "../../games/settings.ts";
import { COMMANDS } from "./commands.ts";
import { hovered } from "../context.ts";
import { buildingAt } from "@iso-engine/game/growing/parts.ts";
import type { PlayController } from "../controller.ts";

/** A key pressed, as the browser tells it. */
export type PlayKey = KeyPress & { shiftKey?: boolean; altKey?: boolean; repeat?: boolean };

/** Where the browser remembers a detail view left on. */
const DETAILS_KEY = "zeoiso-vue-reglages";

export class Controls {
  /** The detail view is on (Alt held; `detailMode.stays`: `detailMode.mode` is not off). */
  details = false;
  /** Alt is down and nothing else happened: letting it go passes to the next view. */
  private altAlone = false;
  /** What the next click on the ground places (a site a window asked for). */
  armed: ((x: number, y: number) => void) | null = null;

  constructor(private play: PlayController) {
    detailMode.mode = detailMode.stays && globalThis.localStorage ? loadMode(gameStore().getItem(DETAILS_KEY)) : "off";
    this.details = detailMode.mode !== "off";
    setMapUnder((x, y) => this.buildingAt(x, y));
  }

  /** The building (or part) with a window under a point of the page, where a good is let go. */
  private buildingAt(x: number, y: number): number | null {
    if (!this.play.session || globalThis.document?.elementFromPoint(x, y)?.tagName !== "CANVAS" || !this.play.scene.player.top) return null;
    this.play.mouse = { x, y, inside: true };
    this.play.aimNow();
    const p = hovered(this.play);
    return p && (this.windowOf(p) || !p.built) ? this.partAt(p) : null;
  }

  /** Alt served for something else (a click, the page left): it does not turn the view. */
  altUsed(): void {
    this.altAlone = false;
  }

  private turnDetails(): void {
    detailMode.mode = nextMode(detailMode.mode);
    this.details = detailMode.mode !== "off";
    if (globalThis.localStorage) gameStore().setItem(DETAILS_KEY, savedMode(detailMode.mode));
  }

  /** The next click on the ground calls `place`; `label` says what it places. */
  arm(label: string, place: (x: number, y: number) => void): void {
    this.play.hand.set(null);
    this.armed = place;
    this.play.screen.hud.message(`${label} : clique sur le sol (clic droit pour annuler).`, "info");
  }

  /** A button goes down on the world (0: left, 2: right). */
  press(button: number, shift = false, ctrl = false): void {
    this.altUsed();
    const s = this.play.session;
    if (!s) return;
    this.play.aimNow();
    const { tile } = this.play.aim;
    if (this.armed) {
      const place = this.armed;
      this.armed = null;
      if (button === 0 && tile) place(tile.x, tile.y);
      else this.play.screen.hud.message("");
      return;
    }
    if (this.play.hand.tool) return this.play.hand.press(button, shift);
    const { top } = this.play.scene.player, p = top ? hovered(this.play) : null, opens = !!p?.built && this.windowOf(p);
    if (ctrl && p && opens) this.swap(p, button === 2);
    else if (button === 2 && p) this.play.hand.takeBack(p);
    else if (button === 0 && p && opens) this.play.gather.lend(p) || this.play.screen.hud.openDepot(this.partAt(p));
    else if (button === 0) {
      // a held click builds the site under the mouse (on foot: the one at hand), else harvests
      const site = p ?? (top || this.play.aim.plant ? null : this.play.gather.site());
      if (site) {
        this.play.gather.working = site.id;
        if (p && !p.built && this.isSite(p)) this.play.gather.pressSite(p.id);
      } else this.play.gather.holding = true;
    }
  }

  /** The button is let go at `at`, in the window; none: the page is left. */
  release(at?: Point): void {
    const { session, rules, route, screen } = this.play;
    // the trail ends where the button is let go, even between two frames
    if (at && route.drawing && session && rules) {
      this.play.mouse = { ...at, inside: this.play.mouse.inside };
      this.play.aimNow();
      route.update(rules, session, screen.hud, this.play.aim.tile, at.x, at.y);
    }
    const clicked = this.play.gather.clicked();
    if (clicked !== null && at) screen.hud.openDepot(clicked);
    this.play.gather.release();
    if (!detailMode.stays) this.details = false;
    if (!at) this.altUsed();
    if (route.drawing && session && rules) route.end(rules, session, screen.hud);
    this.play.hand.release();
  }

  /** A key goes down in the game. True: it is ours, the browser must not use it. */
  keyDown(e: PlayKey): boolean {
    if (!DETAIL_KEYS.includes(e.code)) this.altUsed();
    if (e.code === FIXED_KEYS.close) {
      if (this.play.route.drawing) this.play.route.cancel(); // the tool stays in hand
      else if (this.play.hand.tool) this.play.hand.set(null);
      else if (this.play.rules) this.play.screen.hud.closeTop();
      return false;
    }
    if (DETAIL_KEYS.includes(e.code)) {
      if (!detailMode.stays) return this.details = true;
      if (!e.repeat) this.altAlone = !e.ctrlKey && !e.metaKey && !e.shiftKey;
      return true;
    }
    const action = actionOf(liveKeys(), e), shift = !!e.shiftKey;
    if (action === "annuler" || action === "refaire") {
      if (!e.repeat) this.play.hand.undo(action === "refaire" || shift);
      return true;
    }
    if (!action || !this.play.rules) return false;
    if (action === "recolter") this.play.gather.holding = true;
    if (e.repeat || e.ctrlKey || e.metaKey) return false;
    COMMANDS[action]?.(this.play, { shift, alt: !!e.altKey });
    return false;
  }

  /** A key goes up. True: it is ours. */
  keyUp(e: PlayKey): boolean {
    if (actionOf(liveKeys(), e) === "recolter") this.play.gather.holding = false;
    if (!DETAIL_KEYS.includes(e.code)) return false;
    if (!detailMode.stays) this.details = false;
    else if (this.altAlone) this.turnDetails();
    this.altAlone = false;
    return true;
  }

  /** A building not built yet (not a wreck to search, not a piece of another): a click opens its window. */
  private isSite(p: Placed): boolean {
    return !p.part && !this.play.rules!.builds.find((b) => b.id === p.build)?.salvage;
  }

  /** A click on it opens its window. */
  /** On a tile of a part, the part; else the building. */
  private partAt(p: Placed): number {
    const tile = this.play.aim.tile, at = tile && buildingAt(this.play.session!.state, tile.x, tile.y);
    return at?.part?.of === p.id ? at.id : p.id;
  }

  private windowOf(p: Placed): boolean {
    return !!this.play.rules!.builds.find((b) => b.id === p.build)?.grows || hasWindow(this.play.rules!.builds.find((b) => b.id === p.build)) || hasExtras(this.play.rules!, p.build) || !!this.play.rules!.builds.find((b) => b.id === p.build)?.townHall;
  }

  /** All these goods of the bag go in a reserve; those it refuses are told once, together. */
  private putAll(p: Placed, items: string[]): void {
    const { state } = this.play.session!, rules = this.play.rules!, left: string[] = [];
    for (const item of items) {
      const { why } = destination(state, rules, [p.id], item);
      if (why) left.push(why);
      else this.play.act({ type: "deposit", id: p.id, item, n: count(this.play.session!.state.inventory, item) });
    }
    if (!left.length) return;
    const one = new Set(left).size === 1 ? left[0].replace(/\.$/, "") : "La réserve ne les prend pas";
    this.play.screen.hud.message(left.length === 1 ? left[0] : `${left.length} sortes d’objets restent dans ton sac. ${one}.`, "bad");
  }

  /** Ctrl + click: all that the building takes goes in and what it made comes out; with the right button (`out`) a reserve is emptied. */
  private swap(p: Placed, out: boolean): void {
    const bag = this.play.session!.state.inventory, def = this.play.rules!.builds.find((b) => b.id === p.build);
    const has = (item: string) => count(this.play.session!.state.inventory, item);
    const empty = () => [...p.store].forEach((o) => this.play.act({ type: "take", id: p.id, item: o.id, n: o.n }));
    if (def?.workshop) {
      empty();
      for (const item of fillMoves(this.play.session!.state, this.play.rules!, p.id)) this.play.act({ type: "deposit", id: p.id, item, n: has(item) });
    } else if (def?.role === "depot" && out) empty();
    else if (def?.role === "launchpad" && !out) for (const g of padGoods(this.play.session!.state, this.play.rules!, p)) this.play.act({ type: "deposit", id: p.id, item: g.id, n: g.n });
    else if (def?.role === "depot") this.putAll(p, [...new Set(bag.slots.map((x) => x.id))]);
  }
}
