/** The player: walks, does a gesture for a moment, and is drawn. */
import { vehicleLabel } from "../../../../../../libs/engine/registry/drawnLabels.ts";
import type { SceneSprite } from "../../../../../../iso-game/protocol/scene.ts";
import type { DrawList } from "../../../../../../iso-game/page/drawList.ts";
import type { GameEvent, GameState, Point, Rules } from "../../../../../../libs/engine/game/types.ts";
import { harvestRuleFor } from "../../../../../../libs/engine/game/rules/lookup.ts";
import { gestureName } from "../../../../../../libs/engine/game/work/tools.ts";
import { hasTrunk } from "../../../../../../libs/engine/generator/map/plants/plants.ts";
import type { ScenePlayer } from "../../../../../../libs/web/gameUi/play/world/scene.ts";
import { castLabel, LANTERN, PLAYER_WALK_FPS, playerRim } from "./cast.ts";
import type { Effects } from "../scene/effects.ts";
import type { SceneIsoParts } from "../scene/sceneIso.ts";
import { dirOf, type Walk } from "./walk.ts";

const FPS: Record<string, number> = { stand: 2, walk: PLAYER_WALK_FPS, gather: 7, chop: 8, mine: 8, build: 8 };

export class PlayerBody {
  /** What the player does with his hands, and the seconds left of it. */
  private doing = { name: "", left: 0 };
  /** The seconds the camera still stays on a place asked for; Infinity: as long as the window that moved it. */
  staying = 0;

  constructor(private parts: SceneIsoParts, private walk: Walk, private list: DrawList, private effects: Effects, private deck: (x: number, y: number) => number) {}

  get working(): boolean {
    return this.doing.left > 0;
  }

  move(dt: number): void {
    this.walk.update(dt);
    if (this.walk.moving) this.doing.left = 0;
    this.doing.left = Math.max(0, this.doing.left - dt);
    const { camera } = this.parts.view, over = this.staying > 0 && (this.staying -= dt) <= 0;
    // whatever moved the view (a place shown, a window, the mouse), he who walks is looked at again
    if (over || camera.free && this.walk.moving) this.staying = 0, camera.back();
  }

  /** The window the camera made room for is closed: back to the player. */
  windowClosed(): void {
    if (this.staying !== Infinity) return;
    this.staying = 0;
    this.parts.view.camera.back();
  }

  /** The player does a gesture for a moment, turned to a place. */
  act(name: string, seconds: number, at?: Point): void {
    this.doing = { name, left: seconds };
    const { pos } = this.walk;
    if (at && Math.hypot(at.x - pos.x, at.y - pos.y) > 0.1) this.walk.dir = dirOf(at.x - pos.x, at.y - pos.y);
  }

  /** The hands at work on a plant or a rock: the body turns to it, and bits fly. */
  gathers(e: Extract<GameEvent, { type: "gesture" }>, s: GameState, rules: Rules): void {
    const p = this.parts.land.plantAt(e.x, e.y, true), rule = p && harvestRuleFor(rules, p.sheet, p.label);
    const at = { x: e.x + 0.5, y: e.y + 0.5 };
    this.act(rule ? gestureName(rule, s, rules) : "gather", rules.settings.gestureSeconds + 0.1, at);
    this.bits(e);
  }

  /** What flies off a plant or a rock at each gesture, the player's or the mayor's. */
  bits(e: Point): void {
    const p = this.parts.land.plantAt(e.x, e.y, true);
    this.effects.puff(p?.sheet === "VoxRock" ? "dust" : "leaves", e.x, e.y, p && hasTrunk(p) ? 2 : 0);
  }

  sprite(): SceneSprite {
    const { pos, dir, moving, running } = this.walk, gesture = moving ? "walk" : this.doing.left > 0 ? this.doing.name : "stand";
    const round = (v: number) => Math.round(v * 1000) / 1000;
    const lift = this.deck(pos.x - 0.5, pos.y - 0.5);
    return { kind: "sprite", id: "player", ...(lift ? { lift } : {}), label: castLabel(`man_astronaut_${gesture}`), x: round(pos.x - 0.5), y: round(pos.y - 0.5), w: 1, h: 1, dir, clear: true, beam: LANTERN, ...playerRim(), fps: FPS[gesture] * (moving && running ? 1.3 : 1) };
  }

  readonly player: ScenePlayer = ((body: PlayerBody) => ({
    get pos() {
      return body.walk.pos;
    },
    grounded: true,
    top: true,
    get pace() {
      return body.walk.pace;
    },
    set pace(v: number) {
      body.walk.pace = v;
    },
    spawn: (x: number, y: number) => {
      body.walk.place(x, y);
      body.parts.view.camera.back();
    },
    goTop: () => body.parts.view.camera.back(),
    // the astronaut has one drawing: the colours of the suit are not shown in iso
    dress: () => {},
  }))(this);
}
