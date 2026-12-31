/// <reference lib="dom" />
/** Which tabs a composed building has, and what each shows. */
import type { Action, Placed } from "@iso-engine/game/types.ts";
import { beastRows, buildingExtras } from "../../../../../../libs/web/gameUi/build/buildingExtras.ts";
import { note, title } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { researchPanel } from "../../../../../../libs/web/gameUi/research/window/researchPanel.ts";
import type { GrowFlag } from "../../../../../../iso-game/page/growFlag.ts";
import type { GrowChoice } from "../../play/growing/growChoice.ts";
import type { Delayed } from "../parts/delayed.ts";
import { speedFold } from "./explainBlock.ts";
import { stateLine } from "./headLine.ts";
import { growImprove } from "./growImprove.ts";
import { partRows } from "./growRows.ts";
import type { GrowView } from "./growView.ts";
import { homeTab } from "./homeTab.ts";
import { reserveTab } from "./inventoryTab.ts";
import { withBag } from "../bag/bagFoot.ts";
import type { PopTarget } from "../building/limitEdit.ts";
import { monumentBlocks } from "./monumentTab.ts";
import type { Tab } from "../parts/tabs.ts";
import { postAmong, TRADE_TAB, tradeTab } from "./tradeTab.ts";
import { hasTrains, type TrainsHost, trainsTab } from "./trainsTab.ts";
import { carriersPart, hasTransport, transportTab } from "./transportTab.ts";
import { canStop } from "./workControls.ts";
import { h } from "../../../../../../libs/web/dom.ts";

export interface TabsOf {
  choice: GrowChoice | null;
  flag: GrowFlag | null;
  wait: Delayed;
  trains(): TrainsHost;
  /** The panel of one number of an exchange. */
  routeLimit(of: Pick<PopTarget, "anchor" | "id" | "item" | "own">): void;
}

/** A part with nothing to set (a lamp, a square that only lights): one dim line says it. */
function stillLine(v: GrowView, q: Placed, act: (a: Action) => void): HTMLElement {
  const kind = q.part!.kind, name = v.g.kinds.find((k) => k.id === kind)?.name ?? v.rules.builds.find((b) => b.id === q.build)!.name;
  const said = buildingExtras(v.s, v.rules, q, act).map((e) => e.textContent).join(" ");
  return h("p", { class: "dim", dataset: { part: String(q.id), kind } }, `${name}${q.part!.n > 1 ? ` ×${q.part!.n}` : ""}${said ? ` : ${said}` : ""}`);
}

/** The tabs of this building: only those that have something, four at most. */
export function growTabs(v: GrowView, o: TabsOf): Tab[] {
  const { s, p, def, parts, rules } = v, act = (a: Action) => v.on.act(a);
  const schools = parts.filter((q) => rules.builds.find((b) => b.id === q.build)?.school);
  const teaches = !!def.archive || schools.length > 0 || !!rules.builds.find((b) => b.id === p.build)?.school;
  const depot = def.role === "depot", home = !!def.houses;
  const work = parts.filter((q) => !schools.includes(q));
  const still = (q: Placed) => !canStop(v, q) && !q.store.length && !beastRows(s, rules, q, act).length;
  // the lines of the building itself: power, beasts, what is left to bring
  const mine = [...beastRows(s, rules, p, act), ...buildingExtras(s, rules, p, act)];
  const rows = (list: Placed[]) => [...partRows(v, list.filter((q) => !still(q))), ...list.filter(still).map((q) => stillLine(v, q, act))];
  const relays = parts.filter((q) => q.part!.porters !== undefined);
  const monuments = v.room.quarter ? monumentBlocks(v) : { building: [], done: [] };
  const out: Tab[] = [];
  // a home with nothing to set says its lamps and squares under its people
  const quiet = home && work.every(still);
  if (home) out.push({ id: "habitants", label: "Habitants", body: () => [...homeTab(v), ...(quiet ? mine : []), ...rows(quiet ? work : work.filter(still))] });
  const research: Tab[] = !teaches ? [] : [{
    id: "recherche", label: "Recherche", body: () => [
      ...(def.archive ? mine : []),
      researchPanel(s, rules, act),
      ...monuments.building,
      ...rows(def.archive ? [...schools, ...work.filter((q) => q.part!.porters === undefined)] : schools),
      ...monuments.done,
    ],
  }];
  // a place of research first says what is searched; a building that also teaches says it after its workshops
  if (def.archive) out.push(...research);
  // the porters of a storage; in a research place its other parts are with the research
  const porters = (): HTMLElement[] => {
    const places = relays.reduce((n, q) => n + q.part!.porters!, 0), at = relays.reduce((n, q) => n + s.citizens.filter((z) => z.job === q.id && !z.stuck).length, 0);
    return [...(places ? [note(`Porteurs : ${at} / ${places}`)] : []), ...rows(def.archive ? relays : work)];
  };
  if (depot) {
    out.push({ id: "reserve", label: "Réserve", body: () => [...(def.archive ? [] : mine), ...reserveTab(v)] });
    const post = rules.settings.trade && postAmong(rules, parts);
    if (post) out.push({ id: TRADE_TAB, label: "Échanges", body: () => tradeTab(v, post, (of) => o.routeLimit({ ...of, id: post.id })) });
  } else if (!def.archive && !quiet && (work.length || !home && !teaches)) {
    out.push({ id: "ateliers", label: "Ateliers", body: () => [...mine, ...(work.length ? rows(home ? work.filter((q) => !still(q)) : work) : [note("Aucun atelier : ajoutes-en dans l'onglet Bâtir ici.")])] });
  }
  const trains = hasTrains(s, rules, p);
  if (depot || trains || hasTransport(v)) {
    out.push({ id: "transport", label: "Transport", body: () => [...(depot ? carriersPart(v, porters()) : []), ...(hasTransport(v) ? transportTab(v) : []), ...(trains ? trainsTab(v, o.trains()) : [])] });
  }
  if (!def.archive) out.push(...research);
  if (mine.length && !out.some((t) => ["habitants", "recherche", "reserve", "ateliers"].includes(t.id))) out.push({ id: "infos", label: "Infos", body: () => [title("Ce bâtiment"), ...mine] });
  out.push({ id: "amelioration", label: "Bâtir ici", body: () => growImprove(v, o.choice, o.wait, o.flag) });
  // a monument where nothing is taught: with the first tab
  const lone = teaches ? [] : [...monuments.building, ...monuments.done];
  // the first tab says first how it goes, and last why the quarter is faster or slower
  const first = out[0], body = first.body;
  out[0] = { ...first, body: () => [stateLine(v, parts), ...body(), ...lone, ...speedFold(v)] };
  return withBag(v, out);
}
