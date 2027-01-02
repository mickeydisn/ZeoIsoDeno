/** What the player and the page tell the mayor: his mode, orders, the big pylon, and what the plan has for him. */
import { noted } from "../history/record.ts";
import { finite, placedOf, Refusal } from "../common.ts";
import type { Ctx } from "../ctx.ts";
import { growsOf } from "../growing/lookup.ts";
import { loadHabits } from "../mayor/know/habits.ts";
import { cancelRoad } from "../roads/works.ts";
import { buildOf } from "../rules/lookup.ts";
import { answered } from "./day/act.ts";
import { doorOf, hallOf, quarterBuilds } from "./hall.ts";
import { TUNE } from "./tune.ts";
import { handsOf } from "./hands.ts";
import { newSelf, putAway } from "./self.ts";
import { giveTask, KINDS } from "./task.ts";
import { AIDE, type MayorAction, type MayorOrder, type MayorState, MODES, newMayor, type Section } from "./types.ts";

/** What he was doing stops there: what is laid and built stays. */
function leave(c: Ctx, m: MayorState): void {
  for (const w of c.s.roadWorks?.list ?? []) if (w.by === "mayor") cancelRoad(c, w.id);
  delete m.job, delete m.ahead, delete m.asked, delete m.rest, delete m.lost, delete m.why;
  m.phase = "idle", m.timer = 0, m.route = [], m.skipped = [];
}

function checked(c: Ctx, o: MayorOrder): MayorOrder {
  switch (o?.do) {
    case "extend":
      return { do: "extend", left: TUNE.playerOrders.streets };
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
  const { s } = c, config = a.config ?? s.mayor?.config ?? AIDE, def = c.rules.settings.mayors?.[config];
  loadHabits(c.rules);
  // who has the player's character needs no totem: he may found the city
  if (!hallOf(s, c.rules) && def?.hands !== "player" || (a.config !== undefined && !def) || (a.mode !== undefined && !MODES.includes(a.mode)) || (a.pull && !finite(a.pull.x, a.pull.y))) throw new Refusal("unknown");
  if (!s.mayor && !a.config && (!a.mode || a.mode === "off")) throw new Refusal("unknown");
  const m = s.mayor ??= newMayor(s.seed);
  if (config !== (m.config ?? AIDE)) {
    leave(c, m);
    m.config = config, m.orders = [];
    delete m.mind;
  }
  if (a.mind) m.mind = a.mind;
  if (a.mode !== undefined && a.mode !== m.mode) {
    m.mode = a.mode, m.orders = [];
    leave(c, m);
    delete m.doing, delete m.task, delete m.next;
    if (a.mode === "off") putAway(c, m);
  }
  // in a player's game he has a body of his own: at the totem, or beside the player while there is none
  if (def?.hands === "player" && m.mode !== "off" && !m.self) {
    const hall = hallOf(s, c.rules);
    m.self = newSelf(s, hall ? doorOf(hall) : s.player ? { x: s.player.x + 2, y: s.player.y } : s.home ?? { x: 0, y: 0 });
  }
  if (a.task !== undefined) giveTask(c, m, a.task);
  if (a.next) m.next = a.next.filter((t) => KINDS.includes(t?.do)).slice(0, 4);
  // a trip of his: kept in the history alone
  if (a.trip) noted(c, "trip", a.trip.to, a.trip.seconds);
  if (a.doing) m.mode === "advice" && m.task && (m.doing = true);
  else if (a.doing === false) delete m.doing;
  if (a.order) {
    if (m.mode !== "orders" && m.mode !== "advice" || m.orders.length >= TUNE.playerOrders.waiting) throw new Refusal("unknown");
    m.orders = [...m.orders, checked(c, a.order)];
    if (m.orders.length === 1) m.skipped = [];
    delete m.lost, delete m.why;
  }
  if (a.drop !== undefined) {
    if (!m.orders[a.drop]) throw new Refusal("unknown");
    m.orders = m.orders.filter((_, i) => i !== a.drop);
    // his roads stop with the order of his own hands; the player's are paid and stay
    if (a.drop === 0 && handsOf(m, c.rules) === "own") leave(c, m);
  }
  if (a.pull !== undefined) {
    if (a.pull) m.pull = { x: Math.round(a.pull.x), y: Math.round(a.pull.y) };
    else delete m.pull;
    // the section begun is ended; what is only thought of is thought again
    m.skipped = [], delete m.ahead;
    if (m.phase === "think") delete m.asked;
  }
}

const whole = (t: unknown): boolean => Number.isInteger((t as { x?: number })?.x) && Number.isInteger((t as { y?: number })?.y);
const sound = (s: Section): boolean =>
  Array.isArray(s?.roads) && s.roads.flat().length <= TUNE.playerOrders.sectionMost && s.roads.every((r) => r.length && r.every(whole)) && (s.roads.length > 0 || !!s.quarter) && (!s.quarter || whole(s.quarter) && s.quarter.corners.every(whole));

/** An answer nobody waits for any more is left. */
export function planMayor(c: Ctx, a: Extract<MayorAction, { type: "mayorPlan" }>): void {
  const m = c.s.mayor;
  if (!m?.asked || m.asks !== a.n) return;
  loadHabits(c.rules);
  if (!Array.isArray(a.sections) || !a.sections.every((s) => sound(s) && c.rules.settings.pathKinds[s.path])) throw new Refusal("unknown");
  answered(c, m, a.sections);
}
