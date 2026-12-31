/// <reference lib="dom" />
/** The tabs of a building that is not composed: only those that have something. */
import { beastRows, buildingExtras, hasExtras } from "../../../../../../libs/web/gameUi/build/buildingExtras.ts";
import { homeView } from "../../../../../../libs/web/gameUi/build/homeRows.ts";
import { researchPanel } from "../../../../../../libs/web/gameUi/research/window/researchPanel.ts";
import { hasWindow, sorterBody } from "../../../../../../libs/web/gameUi/windows/machine.ts";
import { placesOf } from "@iso-engine/game/conf.ts";
import { note } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { tiles } from "../../../../../../libs/web/gameUi/kit/tile.ts";
import { speedFold } from "../quarter/explainBlock.ts";
import { stateLine } from "../quarter/headLine.ts";
import type { Delayed } from "../parts/delayed.ts";
import { carriersPart, filtersTab } from "../quarter/filtersTab.ts";
import { emptyHome, homeTab } from "../quarter/homeTab.ts";
import { demolishCard, improveCards, levelNotes } from "./improve.ts";
import { inventoryTab } from "../quarter/inventoryTab.ts";
import type { Tab } from "../parts/tabs.ts";
import type { Win } from "../parts/win.ts";
import { totemTab } from "./totemTab.ts";
import { workTab } from "../quarter/workTab.ts";

export function classicTabs(v: Win, wait: Delayed, openTown: () => void = () => {}): Tab[] {
  const { s, rules, p, def } = v, act = (a: Parameters<Win["on"]["act"]>[0]) => v.on.act(a);
  const beasts = def.role === "relay" ? [] : beastRows(s, rules, p, act);
  // power, what is left to bring, the launch pad, the tool given
  const lines = buildingExtras(s, rules, p, act);
  const out: Tab[] = [];
  const home = !!homeView(s, rules, p);
  if (def.townHall && p.built) out.push({ id: "totem", label: "Totem", body: () => totemTab(v, openTown).filter((e): e is HTMLElement => !!e) });
  if (home && def.houses) out.push({ id: "habitants", label: "Habitants", body: () => homeTab(v) });
  const depot = def.role === "depot", school = !!def.school, pad = def.role === "launchpad";
  const works = !depot && hasWindow(def) || !depot && placesOf(def, p) > 0;
  if (school) {
    out.push({
      id: "recherche", label: "Recherche", body: () => [researchPanel(s, rules, (build) => {
        v.on.build(build);
        v.close();
      }, act), ...workTab(v, lines)],
    });
  }
  if (depot) {
    out.push({ id: "inventaire", label: "Inventaire", body: () => [...lines, ...inventoryTab(v)] });
    out.push({ id: "filtres", label: "Filtres", body: () => filtersTab(v) });
    out.push({ id: "transport", label: "Transport", body: () => carriersPart(v) });
  }
  if (works && !school && !def.arm) out.push({ id: "travail", label: "Travail", body: () => workTab(v, [...(def.role === "relay" ? beastRows(s, rules, p, act) : []), ...lines]) });
  if (def.arm) out.push({ id: "reglages", label: "Réglages", body: () => sorterBody(s, rules, p) });
  if (beasts.length) out.push({ id: "betes", label: "Bêtes", body: () => beasts });
  if (home && !def.houses) out.push({ id: "habitants", label: "Habitants", body: () => homeTab(v) });
  if (lines.length && !works && !depot && !school) out.push({ id: pad ? "capsule" : "infos", label: pad ? "Capsule" : "Infos", body: () => lines });
  const better = improveCards(v, p), down = demolishCard(v, wait), more = levelNotes(v);
  const empties = home && !!def.houses;
  if (better.length || down.length || more.length || empties) {
    out.push({ id: "amelioration", label: "Bâtir ici", body: () => [...(better.length ? [tiles(better)] : []), ...more, ...(down.length ? [tiles(down)] : []), ...(empties ? emptyHome(v) : [])] });
  }
  // a hut or a fire with nothing to do nor to change still says how it is
  if (!out.length && !hasExtras(rules, p.build)) out.push({ id: "infos", label: "Infos", body: () => [note(p.built ? "En bon état." : "En chantier.")] });
  if (out.length) {
    const first = out[0], body = first.body;
    out[0] = { ...first, body: () => [stateLine(v, [p]), ...body(), ...speedFold(v)] };
  }
  return out;
}
