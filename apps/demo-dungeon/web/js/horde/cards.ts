/** What a block that rose does in the night: its piece names it, and one of what that piece may do. Pure. */
import type { Offered, PowerId } from "./plan.ts";
import type { Night } from "./night.ts";

export interface Card {
  target: string;
  power: PowerId;
  name: string;
}
const TURRETS: readonly PowerId[] = ["tower", "forge"];
/** Of what the piece may do, that the town has least; a turret one for the first block and whenever they are under a third. */
export function cardOf(night: Night, target: string): Card {
  const open: Offered[] = night.plan.chapters.flatMap((c) => c.pieces), piece = open.find((p) => p.target === target);
  const powers = piece?.powers ?? ["store"], count = (p: PowerId) => night.blocks.filter((b) => b.power === p).length;
  const short = TURRETS.reduce((n, p) => n + count(p), 0) * 3 <= night.blocks.length;
  const from = short ? powers.filter((p) => TURRETS.includes(p)) : powers;
  const power = [...(from.length ? from : short ? [TURRETS[night.blocks.length % 2]] : powers)].sort((a, b) => count(a) - count(b))[0];
  return { target, power, name: piece?.name ?? target };
}
