/** What shines, what is explored, and the town totem when it changes its look. */
import { LAMPS, poolOf } from "@iso-engine/core/placed/lamps.ts";
import type { SceneLight, SceneMood } from "../../../../../../iso-game/protocol/scene.ts";
import type { GameState, Rules } from "../../../../../../libs/engine/game/types.ts";
import { isTownTotem, totemLook } from "../../../../../../libs/engine/game/goals/totem.ts";
import type { Effects } from "./effects.ts";
import { PYLON_LIGHT } from "../../../../../../libs/engine/game/current/current.ts";
import { pylonLamps } from "../network/wires.ts";
import { boxOf } from "../hand/marks.ts";

/** The lit pool of a lamp, part of the reach of its light in the rules. */
const POOL = 0.3, CRYSTAL_POOL = 0.38;
/** Past this pool a stronger light hardly reaches further: a campfire lit half the village. */
const WIDE = 3, MORE = 0.15;
const pool = (r: number): number => Math.min(r, WIDE + Math.max(0, r - WIDE) * MORE);
/** Tiles of a side of the areas asked to the fog, and how many on each side of the player's own. */
export const AREA = 16, AREAS = 14;

export function lampLights(s: GameState, rules: Rules): SceneLight[] {
  // the lit pylons of the quarters
  const pylons = pylonLamps(s, rules).filter((l) => l.lit).map((l) => ({ x: l.x + 0.5, y: l.y + 0.5, r: pool(PYLON_LIGHT * CRYSTAL_POOL), ...colored(l.color) }));
  return [...pylons, ...placedLights(s, rules)];
}

const colored = (color: string | undefined) => color ? { color } : {};

/** The colour of a quarter: all that shines in it throws this one, whatever it is (its lamps, a fire, its pylon). */
export function quarterPool(s: GameState, rules: Rules, id: number): string | undefined {
  const build = s.placed.find((p) => p.id === id)?.build;
  return poolOf(rules.builds.find((b) => b.id === build)?.grows?.family);
}

function placedLights(s: GameState, rules: Rules): SceneLight[] {
  return s.placed.flatMap((p) => {
    const def = p.built ? rules.builds.find((b) => b.id === p.build) : undefined, light = def?.light, b = boxOf(p.cells);
    if (!def || !light) return [];
    // an open fire by what it is, in whatever colour its quarter gives it
    const fire = def.role === "fire" || def.building === "feu_de_camp" || light.color === "#ff8a3c" || p.part?.kind === "hearth";
    // a crystal alone: the pool is larger and of a richer colour than the light of the rules
    const tint = /^deco_lampe_([a-z]+)_/.exec(p.build)?.[1];
    const color = (p.part && quarterPool(s, rules, p.part.of)) ?? (tint ? LAMPS.tints[tint as keyof typeof LAMPS.tints]?.pool : light.color);
    const lit = { r: pool(light.radius * (tint ? CRYSTAL_POOL : POOL)), ...colored(color), ...(fire ? { fire: p.id } : {}) };
    return p.part ? p.cells.map((c) => ({ x: c.x + 0.5, y: c.y + 0.5, ...lit })) : [{ x: b.x + b.w / 2, y: b.y + b.h / 2, ...lit }];
  });
}

/** The areas known round the player's own, at (cx, cy) the first of them; undefined: all are. */
export function explored(cx: number, cy: number, seen: (x: number, y: number) => boolean): SceneMood["explored"] {
  const n = 2 * AREAS + 1;
  let areas = "";
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) areas += seen((cx + i + 0.5) * AREA, (cy + j + 0.5) * AREA) ? "1" : "0";
  return areas.includes("0") ? { size: AREA, cx, cy, n, areas } : undefined;
}

export class TotemRise {
  /** The town totem last seen and its look. */
  private totemKey = "";

  constructor(private effects: Effects) {}

  /** The town totem changed its look in play: dust and stars, as for what rises. The first look seen is not a change. */
  look(s: GameState, rules: Rules): void {
    const totem = s.placed.find((p) => p.built && isTownTotem(rules.builds.find((d) => d.id === p.build)));
    const look = totem && totemLook(s, rules), key = look ? `${totem!.id}:${look.stage}:${look.signs.map((x) => x.id)}` : "";
    if (totem && this.totemKey && this.totemKey !== key && this.totemKey.startsWith(`${totem.id}:`)) {
      const b = boxOf(totem.cells), x = b.x + Math.floor(b.w / 2), y = b.y + Math.floor(b.h / 2);
      this.effects.puff("dust", x, y, 1), this.effects.puff("star", x, y, 4);
    }
    this.totemKey = key;
  }
}
