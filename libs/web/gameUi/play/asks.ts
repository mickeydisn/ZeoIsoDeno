/** What the player asks from the screen: its buttons, its windows, and the places it sends the camera to. */
import { monumentModel } from "@iso-engine/game/totem.ts";
import type { Suggestion } from "@iso-engine/game/assistant.ts";
import { centerOf } from "@iso-engine/game/graph.ts";
import { tileOf } from "@iso-engine/game/roads.ts";
import type { Point } from "@iso-engine/game/types.ts";
import { sortBag } from "../bagLogic.ts";
import type { WindowHost } from "../dock/windows.ts";
import { sound } from "../sound.ts";
import type { PlayController } from "./controller.ts";
import type { ScreenAsks, Target } from "./screen.ts";
import { tilesAround } from "./tiles.ts";

/** Seconds the camera stays on a place asked from a window ("Y aller"), unless the player walks. */
const STAY = 600;

export class Asks {
  constructor(private play: PlayController) {}

  all(): ScreenAsks {
    return {
      scene: this.play.scene,
      hud: {
        act: (a) => void this.play.act(a),
        craft: (recipe, n) => void this.play.act({ type: "craft", recipe, n }),
        sort: () => this.sortBag(),
        set: (id, set) => void this.play.act({ type: "configure", id, set }),
        cancel: (index) => void this.play.act({ type: "cancel", index }),
        newGame: () => this.play.newGame(),
        build: (id) => this.play.hand.pickBuild(id),
        remove: (id) => {
          const p = this.play.session?.state.placed.find((q) => q.id === id);
          if (p) this.play.hand.takeDown(p, true);
        },
        move: (id) => {
          const { session, rules } = this.play, p = session?.state.placed.find((q) => q.id === id);
          if (p && rules) this.play.hand.pickMove(id, monumentModel(session!.state, rules, p));
        },
        path: () => this.play.hand.pickPath(),
        research: (unlock) => void this.play.act({ type: "research", unlock }),
        take: (id, item, n) => void this.play.act({ type: "take", id, item, n }),
        deposit: (id, item, n) => void this.play.act({ type: "deposit", id, item, n }),
        goTo: (id) => this.goTo(id),
        slot: (i) => this.play.hand.useSlot(i),
        clearSlot: (i) => this.play.hand.hotbar?.clear(i),
      },
      session: () => this.play.session,
      goToThing: (t) => this.goToThing(t),
      goToOuting: () => {
        const o = this.play.outingNow();
        if (o) this.lookAtTile(o.at);
      },
      visited: (n) => void this.play.act({ type: "visit", n }),
      windowHost: () => this.windowHost(),
      plan: (s) => this.plan(s),
    };
  }

  /** What the windows of the later systems see and may ask. */
  private windowHost(): WindowHost {
    const { screen } = this.play;
    return {
      rules: this.play.rules!,
      state: this.play.session!.state,
      view: this.play.view,
      tool: (kind) => {
        screen.closeWindow();
        this.play.route.pick(tileOf(kind));
        this.play.hand.set({ kind: "path" });
      },
      ghost: (build, x, y) => void this.plan({ why: "suggest_beds", build, x, y }),
      act: (a) => {
        const no = this.play.act(a).find((e) => e.type === "refused"), text = no?.type === "refused" ? no.text : "";
        screen.windowSays(text);
        if (text) screen.hud.message(text, "bad");
        return text;
      },
      arm: (label, place) => {
        screen.closeWindow();
        this.play.controls.arm(label, place);
      },
      look: (x, y) => {
        screen.closeWindow();
        this.lookAtTile({ x, y }, STAY);
      },
    };
  }

  /** Lays the assistant's advice as a plan: a site, or a whole prefab. The text of the refusal, or "". */
  private plan(a: Suggestion): string {
    const host = this.windowHost(), { models } = this.play.scene;
    if (a.prefab) return host.act({ type: "prefab", id: a.prefab, x: a.x, y: a.y });
    const def = host.rules.builds.find((b) => b.id === a.build), model = def && models.modelOf(def, 0, host.state.age);
    if (!model) return "";
    return host.act({ type: "place", build: a.build!, x: a.x, y: a.y, r: 0, cells: tilesAround(models, model, { x: a.x + 0.5, y: a.y + 0.5 }), plan: true });
  }

  /** The bag is sorted (piles joined, order of the rules): only the order of its slots changes. */
  private sortBag(): void {
    const s = this.play.session;
    if (!s || !this.play.rules) return;
    s.state.inventory = sortBag(s.state.inventory, this.play.rules);
    sound.play("sort");
    s.save();
    this.play.screen.hud.render(s.state);
  }

  /** A click on an alert: the camera goes and sees the building. */
  private goTo(id: number): void {
    const p = this.play.session?.state.placed.find((x) => x.id === id);
    if (!p) return;
    const c = centerOf(p);
    this.play.scene.camera.lookAt({ x: c.x + 0.5, y: c.y + 0.5 });
  }

  /** A click on the "to do" line: the building, or the nearest tree or rock that gives the item. */
  private goToThing(t: Target): void {
    // the researches belong to the menus (menus.ts), which listen for this
    if (t.research && t.place === undefined && !t.item) return void globalThis.dispatchEvent(new Event("zeoiso-research"));
    if (t.place !== undefined) return this.goTo(t.place);
    const at = t.item && this.play.session && this.play.rules ? this.play.guide.spotOf(t.item, this.play.session.state, this.play.rules, this.play.view) : null;
    if (at) this.play.scene.camera.lookAt(at);
  }

  private lookAtTile(t: Point, seconds?: number): void {
    const k = this.play.scene.shift + 0.5;
    this.play.scene.camera.lookAt({ x: t.x + k, y: t.y + k }, seconds);
  }
}
