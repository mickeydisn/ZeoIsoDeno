/** What makes the city better without holding the age back: the bonuses, the needs of its people, researches, the square. */
import { kinds } from "../lever/posts.ts";
import { chain } from "../place/gates.ts";
import { dressSquare } from "../place/square.ts";
import type { Wisher } from "./wish.ts";
import { WORTH } from "./worth.ts";
import { HABITS } from "../know/habits.ts";

/** Transport researches the mayor takes on top of the quests, in this order (the port is a store now, not a transport). */
const TRANSPORT = ["gros_porteurs"];

export const bonuses: Wisher = function* ({ needs }) {
  for (const { why, worth, act } of needs.bonuses()) yield { topic: "better", why, worth, act: () => act };
};

/** What costs its people their time today (know/daily.ts), the worst first. */
export const people: Wisher = function* ({ k, needs }) {
  for (const { need, act } of needs.all(new Set(k.outlook?.links.map((l) => l.item)))) yield { topic: need.kind, why: need.kind, worth: need.share, act };
};

/** The transport researches, one at a time (gros_porteurs first: it may help the carriers). */
export const transport: Wisher = function* ({ k: { p, studies } }) {
  const next = TRANSPORT.find((id) => !p.s.unlocks.includes(id) && (p.rules.unlocks.find((u) => u.id === id)?.age ?? 99) <= p.s.age), gates = next ? chain(p, next) : null;
  if (gates?.length) yield { topic: "transport", why: "transport", worth: WORTH.transport(), act: () => studies.list.length ? null : { do: "study", gates } };
};

/** Trains from the far mines to the workshops. */
export const trains: Wisher = function* ({ k, needs }) {
  for (const { item, short, act } of needs.trains.afar()) yield { topic: "transport", why: `far mine for ${item}`, worth: WORTH.hamlet(short), act: () => act };
  const cut = needs.trains.stranded();
  for (const act of needs.trains.next()) yield { topic: "transport", why: act.do === "pay" && act.sort === "piece" ? "posts for the train" : "trains", worth: act.do === "pay" && (act.sort === "village" || act.line === "shuttle" || act.line === "trade") ? WORTH.shuttle() : (cut || k.memory.line) && act.do === "pay" && act.sort === "street" ? WORTH.hamlet(true) : WORTH.trains(!k.p.s.mono?.trains.length), act: () => act };
};

/** The blocks of study: "study2" is better than "study1". */
const studyOf = (build = ""): number => Number(build.match(/^study(\d+)$/)?.[1] ?? 0);

export const studies: Wisher = function* ({ k, people }) {
  const { p } = k, there = p.s.placed.reduce((n, q) => n + (p.def(q.build).school && !q.build.startsWith("school") ? q.part?.n ?? 1 : 0), 0);
  if (there < Math.min(HABITS.wish.studies[k.age - 1], people / HABITS.wish.students)) yield { topic: "studies", why: "studies", worth: WORTH.studies(), act: () => kinds(k, (kind) => studyOf(kind.gives?.work?.build) > 0, (w) => studyOf(w.kind.gives!.work!.build), 1) };
};

/** The square of the town, last of all: never while somebody has no bed. */
export const square: Wisher = function* ({ k, people }) {
  if (k.beds() >= people) yield { topic: "square", why: "square", worth: WORTH.square(), act: () => dressSquare(k.p, k.p.quarters) };
};
