/// <reference lib="dom" />
/** Which tabs a composed building has, and what each shows. */
import type { Action, Placed } from "@iso-engine/game/types.ts";
import { beastRows, buildingExtras } from "../../../../../../libs/web/gameUi/build/buildingExtras.ts";
import { note, title } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { researchPanel } from "../../../../../../libs/web/gameUi/research/window/researchPanel.ts";
import type { GrowFlag } from "../../../../../../iso-game/page/growFlag.ts";
import type { GrowChoice } from "../../play/growing/growChoice.ts";
import type { Delayed } from "./delayed.ts";
import { explainBlock } from "./explainBlock.ts";
import { filtersTab } from "./filtersTab.ts";
import { growImprove } from "./growImprove.ts";
import { partRows } from "./growRows.ts";
import type { GrowView } from "./growView.ts";
import { homeTab } from "./homeTab.ts";
import { inventoryTab } from "./inventoryTab.ts";
import type { PopTarget } from "./limitEdit.ts";
import { monumentsHere, monumentTab } from "./monumentTab.ts";
import type { Tab } from "./tabs.ts";
import { postAmong, TRADE_TAB, tradeTab } from "./tradeTab.ts";
import { hasTrains, type TrainsHost, trainsTab } from "./trainsTab.ts";
import { hasTransport, transportTab } from "./transportTab.ts";

export interface TabsOf {
  choice: GrowChoice | null;
  flag: GrowFlag | null;
  wait: Delayed;
  trains(): TrainsHost;
  /** The panel of one limit of a route of trade. */
  routeLimit(of: Pick<PopTarget, "anchor" | "id" | "item" | "own">): void;
}

/** The tabs of this building: only those that have something. */
export function growTabs(v: GrowView, o: TabsOf): Tab[] {
  const { s, p, def, parts, rules } = v, act = (a: Action) => v.on.act(a);
  const schools = parts.filter((q) => rules.builds.find((b) => b.id === q.build)?.school);
  const teaches = !!def.archive || schools.length > 0 || !!rules.builds.find((b) => b.id === p.build)?.school;
  const depot = def.role === "depot", home = !!def.houses;
  const work = parts.filter((q) => !schools.includes(q));
  // the lines of the building itself: power, beasts, what is left to bring
  const mine = [...beastRows(s, rules, p, act), ...buildingExtras(s, rules, p, act)];
  const rows = (list: Placed[]) => partRows(v, list);
  const out: Tab[] = [];
  if (home) out.push({ id: "habitants", label: "Habitants", body: () => homeTab(v) });
  const research: Tab[] = !teaches ? [] : [{
    id: "recherche", label: "Recherche", body: () => [researchPanel(s, rules, (build) => {
      v.on.build(build);
      // what is now in hand is used on the ground: the window leaves the way
      v.close();
    }, act), ...rows(schools)],
  }];
  // a place of research first says what is searched; a building that also teaches says it after its workshops
  if (def.archive) out.push(...research);
  if (depot) {
    const porters = (): HTMLElement[] => {
      const relays = parts.filter((q) => q.part!.porters !== undefined);
      const places = relays.reduce((n, q) => n + q.part!.porters!, 0), at = relays.reduce((n, q) => n + s.citizens.filter((z) => z.job === q.id && !z.stuck).length, 0);
      return [...(places ? [note(`Porteurs : ${at} / ${places}`)] : []), ...rows(work)];
    };
    out.push({ id: "inventaire", label: "Inventaire", body: () => [...mine, ...inventoryTab(v)] });
    const post = rules.settings.trade && postAmong(rules, parts);
    if (post) out.push({ id: TRADE_TAB, label: "Commerce", body: () => tradeTab(v, post, (anchor, item, limit, set) => o.routeLimit({ anchor, id: post.id, item, own: { limit, set, said: "Pour cette route. Au-delà, ça reste au village." } })) });
    out.push({ id: "filtres", label: "Filtres", body: () => filtersTab(v, porters()) });
  } else if (work.length || !home && !teaches) {
    out.push({ id: "ateliers", label: "Ateliers", body: () => [...mine, ...(work.length ? rows(work) : [note("Aucun atelier : ajoutes-en dans l'onglet Amélioration.")])] });
  }
  if (hasTransport(v)) out.push({ id: "transport", label: "Transport", body: () => transportTab(v) });
  if (!def.archive) out.push(...research);
  if (hasTrains(s, rules, p)) out.push({ id: "trains", label: "Trains", body: () => trainsTab(v, o.trains()) });
  if (mine.length && !out.some((t) => t.id === "inventaire" || t.id === "ateliers")) out.push({ id: "infos", label: "Infos", body: () => [title("Ce bâtiment"), ...mine] });
  out.push({ id: "amelioration", label: "Amélioration", body: () => growImprove(v, o.choice, o.wait, o.flag) });
  if (v.room.quarter && monumentsHere(v).length) out.splice(1, 0, { id: "monument", label: "Monument", body: () => monumentTab(v) });
  // the first tab says why the quarter goes faster or slower
  const first = out[0], body = first.body;
  out[0] = { ...first, body: () => [...explainBlock(s, rules, p.id), ...body()] };
  return out;
}
