/** What the player and the page tell the mayor: his mode, orders, the big pylon, and what the plan has for him. */
import { finite, placedOf, Refusal } from "../common.ts";
import type { Ctx } from "../ctx.ts";
import { growsOf } from "../growing/lookup.ts";
import { cancelRoad } from "../roads/works.ts";
import { buildOf } from "../rules/lookup.ts";
import { answered } from "./act.ts";
import { hallOf, quarterBuilds } from "./hall.ts";
import { type MayorAction, type MayorOrder, type MayorState, MODES, newMayor, type Section } from "./types.ts";

/** Streets of one order to extend; orders waiting at most; tiles of a section at most. */
export const STREETS = 3;
const WAITING = 6, MOST = 600;

/** What he was doing stops there: what is laid and built stays. */
function leave(c: Ctx, m: MayorState): void {
  for (const w of c.s.roadWorks?.list ?? []) if (w.by === "mayor") cancelRoad(c, w.id);
  delete m.job, delete m.asked, delete m.rest, delete m.lost;
  m.phase = "idle", m.timer = 0, m.route = [], m.skipped = [];
}

function checked(c: Ctx, o: MayorOrder): MayorOrder {
  switch (o?.do) {
    case "extend":
      return { do: "extend", left: STREETS };
    case "mend":
      return { do: "mend" };
    case "quarter":
      if (!quarterBuilds(c.s, c.rules).some((b) => b.id === o.build)) throw new Refusal("age_low", { build: buildOf(c.rules, o.build)?.name ?? "" });
      return { do: "quarter", build: o.build };
    case "enlarge": {
      const p = placedOf(c.s, o.id);
      if (!p?.grow?.grown.length || !growsOf(c.rules, p)) throw new Refusal("unknown");
      return { do: "enlarge", id: o.id };
    }
  }
  throw new Refusal("unknown");
}

export function orderMayor(c: Ctx, a: Extract<MayorAction, { type: "mayor" }>): void {
  const { s } = c;
  if (!hallOf(s, c.rules) || (a.mode !== undefined && !MODES.includes(a.mode)) || (a.pull && !finite(a.pull.x, a.pull.y))) throw new Refusal("unknown");
  if (!s.mayor && (!a.mode || a.mode === "off")) throw new Refusal("unknown");
  const m = s.mayor ??= newMayor(s.seed);
  if (a.mode !== undefined && a.mode !== m.mode) {
    m.mode = a.mode, m.orders = [];
    leave(c, m);
  }
  if (a.order) {
    if (m.mode !== "orders" || m.orders.length >= WAITING) throw new Refusal("unknown");
    m.orders = [...m.orders, checked(c, a.order)];
    if (m.orders.length === 1) m.skipped = [];
    delete m.lost;
  }
  if (a.drop !== undefined) {
    if (!m.orders[a.drop]) throw new Refusal("unknown");
    m.orders = m.orders.filter((_, i) => i !== a.drop);
    if (a.drop === 0) leave(c, m);
  }
  if (a.pull !== undefined) {
    if (a.pull) m.pull = { x: Math.round(a.pull.x), y: Math.round(a.pull.y) };
    else delete m.pull;
    // the section begun is ended; what is only thought of is thought again
    m.skipped = [];
    if (m.phase === "think") delete m.asked;
  }
}

const whole = (t: unknown): boolean => Number.isInteger((t as { x?: number })?.x) && Number.isInteger((t as { y?: number })?.y);
const sound = (s: Section): boolean =>
  Array.isArray(s?.roads) && s.roads.flat().length <= MOST && s.roads.every((r) => r.length && r.every(whole)) && (s.roads.length > 0 || !!s.quarter) && (!s.quarter || whole(s.quarter) && s.quarter.corners.every(whole));

/** An answer nobody waits for any more is left. */
export function planMayor(c: Ctx, a: Extract<MayorAction, { type: "mayorPlan" }>): void {
  const m = c.s.mayor;
  if (!m?.asked || m.asks !== a.n) return;
  if (!Array.isArray(a.sections) || !a.sections.every((s) => sound(s) && c.rules.settings.pathKinds[s.path])) throw new Refusal("unknown");
  answered(c, m, a.sections);
}
