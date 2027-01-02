/** The beasts to draw, read in the state: those of the pens, the pack of wolves, the horses at work. Pure. */
import { haulOf } from "@iso-engine/game/work/herds.ts";
import { buildOf } from "@iso-engine/game/rules/lookup.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";

/** What the drawing of the animals reads of the game. */
export interface BeastGame {
  seed: number;
  /** The wild beasts taken are among the plants harvested. */
  harvested: Record<string, number | null>;
  pens: { id: number; x: number; y: number; kind: string; heads: number }[];
  carts: { id: number; x: number; y: number }[];
}

export function beastsOf(s: GameState, rules: Rules): BeastGame {
  const pens = s.placed.flatMap((p) => {
    const herd = p.built ? buildOf(rules, p.build)?.herd : undefined;
    return herd && (p.heads ?? 0) > 0 ? [{ id: p.id, x: p.x, y: p.y, kind: herd.kind as string, heads: p.heads! }] : [];
  });
  // the pack of the evening waits a little way off its pen
  const pack = s.wolves && !s.wolves.done ? s.placed.find((p) => p.id === s.wolves!.pen) : undefined;
  if (pack) pens.push({ id: -pack.id, x: pack.x - 4, y: pack.y + 2, kind: "wolf", heads: 3 });
  // a horse draws each carrier of a relay a stable helps
  const hauled = new Map<number, boolean>(); // by workplace
  const helped = (id: number) => {
    let yes = hauled.get(id);
    if (yes === undefined) {
      const relay = s.placed.find((p) => p.id === id);
      hauled.set(id, yes = !!relay && buildOf(rules, relay.build)?.role === "relay" && haulOf(s, rules, id).load > 1);
    }
    return yes;
  };
  const carts = s.citizens.flatMap((z) => z.job !== null && helped(z.job) ? [{ id: z.id, x: z.x, y: z.y }] : []);
  return { seed: s.seed, harvested: s.harvested, pens, carts };
}
