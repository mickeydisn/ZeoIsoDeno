/**
 * The mayor as the scene shows him (libs/engine/game/cityMayor/): himself, a scholar with a gold line round him, the
 * stakes of the street he lays and the big pylon that draws the city. Pictures of the game only.
 */
import type { SceneThing } from "../../../../../../iso-game/protocol/scene.ts";
import { handsOf } from "../../../../../../libs/engine/game/cityMayor/orders.ts";
import { doorOf, hallOf } from "../../../../../../libs/engine/game/cityMayor/hall.ts";
import { stakesOf } from "../../../../../../libs/engine/game/cityMayor/say.ts";
import type { Citizen, GameState, Rules } from "../../../../../../libs/engine/game/types.ts";
import { PLAYER_WALK_FPS } from "./cast.ts";
import { People } from "./people.ts";

const GOLD = "#ffc94a", PULL = "#a45cff";
/** Not the number of a citizen. */
const ID = -1;
const WORKS = new Set(["stake", "road", "build"]);

export class MayorIso {
  private walker = new People();

  clear(): void {
    this.walker.clear();
  }

  things(s: GameState, rules: Rules, now: number, deck: (x: number, y: number) => number): SceneThing[] {
    const m = s.mayor;
    if (!m || m.mode === "off") return [];
    const out: SceneThing[] = stakesOf(s, m.job).map(({ x, y }) => ({ kind: "sprite", id: `mayor-stake-${x},${y}`, label: "water_post", x, y, w: 1, h: 1, dir: "NE", clear: true, outline: GOLD, outlineWidth: 1 }));
    if (m.pull) {
      const { x, y } = m.pull;
      out.push({ kind: "sprite", id: "mayor-pull", label: "banner_violet_totem_props", x, y, w: 1, h: 1, dir: "NE", clear: true });
      out.push({ kind: "mark", id: "mayor-pull-flag", shape: "flag", x, y, w: 1, h: 1, up: 0, color: PULL });
    }
    // the mayor who has the player's character is the player on screen
    if (handsOf(m, rules) !== "own") return out;
    const hall = m.at ? undefined : hallOf(s, rules), at = m.at ?? (hall && doorOf(hall));
    if (!at) return out;
    const body = { id: ID, name: "", x: at.x, y: at.y, job: null, home: null, carry: null, trip: null } as unknown as Citizen;
    for (const t of this.walker.things({ ...s, citizens: [body] }, rules, now, () => false, deck)) {
      const works = WORKS.has(m.phase) && !t.move;
      out.push({ ...t, id: "mayor", label: t.label.replace(/_none_/, "_scholar_").replace(/_stand$/, works ? "_work" : "_stand"), ...(works ? { fps: PLAYER_WALK_FPS / 2 } : {}), outline: GOLD, outlineWidth: 1, clear: true });
    }
    return out;
  }
}
