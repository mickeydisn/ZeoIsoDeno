/**
 * The robot relays (`BuildDef.robots`): their carriers work like the porters of porters.ts but are
 * not citizens: they take no bed, eat nothing and count in no population.
 */
import type { Ctx } from "../ctx.ts";
import { centerOf } from "../roads/graph.ts";
import { isOff } from "../conf.ts";
import { stepPorter } from "./porters.ts";
import { currentFactor } from "../current/current.ts";
import { buildOf } from "../rules/lookup.ts";
import { putDown } from "../people/leaving.ts";
import type { GameState, Rules } from "../types.ts";

const USES = new WeakMap<Rules, boolean>();

export function stepRobots(c: Ctx, dt: number) {
  const { s, rules } = c;
  let uses = USES.get(rules);
  if (uses === undefined) USES.set(rules, uses = rules.builds.some((b) => b.robots));
  if (!uses && !s.robots) return;
  const relays = s.placed.filter((p) => p.built && buildOf(rules, p.build)?.robots && !isOff(p));
  if (!relays.length && !s.robots) return;
  const robots = s.robots ??= [];
  for (const relay of relays) {
    const want = buildOf(rules, relay.build)!.porters ?? 1;
    for (let n = robots.filter((z) => z.job === relay.id).length; n < want; n++) {
      const at = centerOf(relay);
      robots.push({
        id: s.nextId++, name: "", home: relay.id, job: relay.id, depot: null, phase: "wait",
        x: at.x, y: at.y, carry: null, route: [], leg: 0, timer: 0, why: null, at: relay.id, robot: true,
      });
    }
  }
  c.promised = null;
  for (const z of robots) {
    const relay = relays.find((p) => p.id === z.job);
    if (!relay) continue;
    if (currentFactor(s, rules, relay) <= 0) z.why = { code: "no_power" };
    else stepPorter(c, z, dt);
  }
  delete c.promised;
  // a relay taken back or switched off: its robots go, what they carried returns to a reserve
  s.robots = robots.filter((z) => {
    if (relays.some((p) => p.id === z.job)) return true;
    putDown(c, z);
    return false;
  });
  if (!s.robots.length) delete s.robots;
}

/** The robots of a relay. */
export const robotsOf = (s: GameState, relay: number) => s.robots?.filter((z) => z.job === relay).length ?? 0;
