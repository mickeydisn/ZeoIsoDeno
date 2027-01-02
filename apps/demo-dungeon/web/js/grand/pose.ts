/** How the hero of an arena stands for what it does: strike, dodge, spray, take, bring, fall, cheer. Pure. */
import type { Contest, Pose } from "./contest.ts";

/** Seconds a parcel taken or left is seen, and guests at the square cheered. */
export const HANDLES = 0.45, CHEERS = 0.9;

/** Undefined: it walks or stands. A blow, a fall or the water come before the rest (`Contest.hero.pose`). */
export function poseOf(c: Contest): Pose | undefined {
  if (c.over === "lost") return c.arena.hero.dead ? c.hero.pose : { name: "Tired", at: c.time * 2 % 3 };
  if (c.hero.pose) return c.hero.pose;
  const { handled, time } = c;
  if (handled && time - handled.at < HANDLES) return { name: handled.takes ? "Pickup" : "Plant", at: (time - handled.at) / HANDLES * 3 };
  if (c.parade.flashes.some((f) => f.kind === "arrive" && f.age < CHEERS)) return { name: "Cheer", at: time * 4 % 3 };
  return undefined;
}
