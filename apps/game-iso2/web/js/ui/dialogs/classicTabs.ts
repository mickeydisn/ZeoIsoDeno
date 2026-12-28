/// <reference lib="dom" />
/** The tabs of a building that is not composed: only those that have something. */
import { beastRows, buildingExtras, hasExtras } from "../../../../../../libs/web/gameUi/build/buildingExtras.ts";
import { homeView } from "../../../../../../libs/web/gameUi/build/homeRows.ts";
import { researchPanel } from "../../../../../../libs/web/gameUi/researchPanel.ts";
import { hasWindow, sorterBody } from "../../../../../../libs/web/gameUi/machine.ts";
import { placesOf } from "@iso-engine/game/conf.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { cards } from "./cards.ts";
import { explainBlock } from "./explainBlock.ts";
import type { Delayed } from "./delayed.ts";
import { filtersTab } from "./filtersTab.ts";
import { homeTab } from "./homeTab.ts";
import { demolishCard, improveCards, levelNotes } from "./improve.ts";
import { inventoryTab } from "./inventoryTab.ts";
import { note } from "./squares.ts";
import type { Tab } from "./tabs.ts";
import type { Win } from "./win.ts";
import { workTab } from "./workTab.ts";

export function classicTabs(v: Win, wait: Delayed): Tab[] {
  const { s, rules, p, def } = v, act = (a: Parameters<Win["on"]["act"]>[0]) => v.on.act(a);
  const skin = (list: HTMLElement[]) => list.length ? [h("div", { class: "iso-skin i2-building" }, ...list)] : [];
  const beasts = def.role === "relay" ? [] : beastRows(s, rules, p, act);
  // power, what is left to bring, the launch pad, the tool given
  const lines = buildingExtras(s, rules, p, act).filter((e) => !e.classList.contains("bx-level") && !e.dataset.change);
  const out: Tab[] = [];
  const home = !!homeView(s, rules, p);
  if (home && def.houses) out.push({ id: "habitants", label: "Habitants", body: () => homeTab(v) });
  const depot = def.role === "depot", school = !!def.school, pad = def.role === "launchpad";
  const works = !depot && hasWindow(def) || !depot && placesOf(def, p) > 0;
  if (school) {
    out.push({
      id: "recherche", label: "Recherche", body: () => [...skin([researchPanel(s, rules, (build) => {
        v.on.build(build);
        v.close();
      }, act)]), ...workTab(v, lines)],
    });
  }
  if (depot) {
    out.push({ id: "inventaire", label: "Inventaire", body: () => [...skin(lines), ...inventoryTab(v)] });
    out.push({ id: "filtres", label: "Filtres", body: () => filtersTab(v) });
  }
  if (works && !school && !def.arm) out.push({ id: "travail", label: "Travail", body: () => workTab(v, [...(def.role === "relay" ? beastRows(s, rules, p, act) : []), ...lines]) });
  if (def.arm) out.push({ id: "reglages", label: "Réglages", body: () => [...skin(sorterBody(s, rules, p))] });
  if (beasts.length) out.push({ id: "betes", label: "Bêtes", body: () => skin(beasts) });
  if (home && !def.houses) out.push({ id: "habitants", label: "Habitants", body: () => homeTab(v) });
  if (lines.length && !works && !depot && !school) out.push({ id: pad ? "capsule" : "infos", label: pad ? "Capsule" : "Infos", body: () => skin(lines) });
  const better = improveCards(v, p), down = demolishCard(v, wait), more = levelNotes(v);
  if (better.length || down.length || more.length) out.push({ id: "amelioration", label: "Amélioration", body: () => [...(better.length ? [cards(better)] : []), ...more, ...(down.length ? [cards(down)] : [])] });
  // a hut or a fire with nothing to do nor to change still says how it is
  if (!out.length && !hasExtras(rules, p.build)) out.push({ id: "infos", label: "Infos", body: () => [note(p.built ? "En bon état." : "En chantier.")] });
  if (home && out.length) {
    const first = out[0], body = first.body;
    out[0] = { ...first, body: () => [...explainBlock(s, rules, p.id), ...body()] };
  }
  return out;
}
