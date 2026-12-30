/// <reference lib="dom" />
/**
 * The monument of a quarter (blocks with the role "monument"): its picture and stages, what the next one asks, what
 * comes after it, and the one button: order it, pay the stage, or choose the bonus.
 */
import { priceFactor, peopleShort, waitingStage } from "@iso-engine/game/building.ts";
import { openChoices } from "@iso-engine/game/choices.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { stagesDone } from "@iso-engine/game/monuments.ts";
import { amountOf } from "@iso-engine/game/piles.ts";
import { nameOf } from "@iso-engine/game/rulesLookup.ts";
import { siteStatus } from "@iso-engine/game/siteStatus.ts";
import { scaleCost } from "@iso-engine/game/difficulty.ts";
import type { GrowKind } from "@iso-engine/game/growTypes.ts";
import type { BuildDef, Stack } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { buildPicture } from "../../../../../../libs/web/gameUi/buildPictures.ts";
import { price } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { icon, picture } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { bar, button, note, plural, say, stack } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { choiceArt, showChoice } from "./choiceArt.ts";
import { addUnit } from "./growOrder.ts";
import type { GrowView } from "./growView.ts";
import { closedReason } from "./quarterModel.ts";

/** The monuments of this quarter: each block with its build. */
export function monumentsHere(v: Pick<GrowView, "g" | "rules">): { k: GrowKind; def: BuildDef }[] {
  return v.g.kinds.flatMap((k) => {
    const def = k.role === "monument" ? v.rules.builds.find((b) => b.id === k.gives?.work?.build) : undefined;
    return def?.stages?.length ? [{ k, def }] : [];
  });
}

function one(v: GrowView, k: GrowKind, def: BuildDef): HTMLElement {
  const { s, rules } = v, stages = def.stages!, n = stages.length;
  const mon = s.placed.find((q) => q.build === def.id), ordered = v.units.some((u) => u.kind === k.id) || v.p.grow!.done.some((u) => u.kind === k.id);
  const done = stagesDone(s, rules, def.id), complete = !!mon?.built;
  const now = Math.min(done, n - 1), stage = stages[now];
  const after = def.ageUp !== undefined ? `Le monument fini ouvre l’âge ${def.ageUp}${def.choice?.length ? " et donne un bonus à choisir" : ""}.` : def.choice?.length ? "Le monument fini donne un bonus à choisir." : "";
  const box = (...list: (HTMLElement | null)[]) => {
    const el = stack(...list);
    el.dataset.kind = k.id;
    return el;
  };

  const hero = say([h("b", {}, def.name), h("small", {}, complete ? "Le monument est fini." : after), bar(complete ? 1 : mon?.progress ?? 0),
    h("small", {}, complete ? `${plural(n, "étape")} sur ${n}` : `Étape ${now + 1} sur ${n}`)], "", { picture: picture(buildPicture(def, s.age)) });
  const list = stages.map((st, i) => {
    const over = i < done || complete;
    return say([h("b", { class: over ? "ok" : i === now ? "gold" : "dim" }, `${over ? "✓ " : ""}${st.name}`),
      h("small", {}, over ? st.families ? `${plural(st.families, "habitant")} sont venus` : "Terminée" : st.people ? `Demande ${plural(st.people, "habitant")}` : "À venir")]);
  });
  const out: (HTMLElement | null)[] = [hero, h("h3", {}, "Les étapes"), ...list];

  if (complete) {
    const kept = def.choice?.find((o) => o.id === s.choices?.[def.id]);
    if (kept) out.push(h("h3", {}, "Le bonus gardé"), say(kept.name, kept.text, { picture: choiceArt(kept.id) }));
    else if (openChoices(s, rules).some((c) => c.build === def.id)) out.push(button({ text: "Choisir le bonus", kind: "go", data: { choose: def.id }, press: () => showChoice(def.id) }));
    return box(...out);
  }

  const paying = !mon || waitingStage(def, mon);
  const st = mon ? siteStatus(s, rules, mon) : null;
  const stocks = (id: string) => count(s.inventory, id) + s.placed.filter((q) => q.built && rules.builds.find((b) => b.id === q.build)?.role === "depot").reduce((a, q) => a + amountOf(q.store, id), 0);
  const asked: (Stack & { have: number })[] = !paying ? []
    : st ? st.materials.map((m) => ({ id: m.id, n: m.need, have: m.inBag + m.inReserves }))
    : scaleCost(stages[0].cost, priceFactor(s, rules)).map((c) => ({ ...c, have: stocks(c.id) }));
  const people = stage.people ?? 0;
  if (!paying) out.push(note(`Tout est payé : les habitants bâtissent (${Math.round(mon!.progress * 100)} %).`));
  else if (ordered && !mon) out.push(note("Commandé : les porteurs apportent les matériaux."));
  else {
    out.push(h("h3", {}, `Pour : ${stage.name}`), price(rules, asked, { have: (id) => asked.find((c) => c.id === id)!.have }),
      people ? h("div", { class: "ui-row" }, icon("people"), h("span", {}, "Habitants"), h("b", { class: s.citizens.length >= people ? "ok" : "bad" }, `${Math.min(s.citizens.length, people)} / ${people}`)) : null);
  }

  // what this stage brings once finished
  const opens = rules.unlocks.filter((u) => u.stage?.build === def.id && u.stage.n === now + 1);
  const gifts: [string, string][] = [];
  if (stage.families) gifts.push([`${plural(stage.families, "habitant")} arrivent`, "s’ils ont un lit"]);
  if (opens.length) gifts.push([`${plural(opens.length, "recherche")} s’ouvrent`, `${opens.slice(0, 3).map((u) => u.name).join(", ")}${opens.length > 3 ? "…" : ""}`]);
  if (now === n - 1 && def.ageUp !== undefined) gifts.push([`L’âge ${def.ageUp} s’ouvre`, rules.ages.find((a) => a.id === def.ageUp)?.name ?? ""]);
  if (now === n - 1 && def.choice?.length) gifts.push(["Un bonus à choisir", "gardé toute la partie"]);
  if (gifts.length) out.push(h("h3", {}, "Quand l’étape est finie"), ...gifts.map(([a, b]) => say(a, b)));

  if (!mon && !ordered) {
    const why = closedReason(v, k), no = why?.text ?? v.blocked.get(k.id);
    out.push(button({
      text: no ? `Commander : ${no}` : `Commander : ${k.name}`, kind: "go", off: !!no && !why?.study || v.starting ? no ?? "Les premières pièces se montent" : "",
      // a research is shown by the window (`data-study`)
      data: why?.study ? { study: why.study } : { order: k.id }, press: why?.study ? undefined : () => v.on.act({ type: "growOrder", id: v.p.id, units: addUnit(v.units, k.id) }),
    }));
  } else if (mon && paying && st) {
    const short = st.short.map((x) => `${nameOf(rules, x.id)} ×${x.n}`);
    const missing = peopleShort(s, def, mon);
    if (missing) short.push(plural(missing.need - missing.have, "habitant"));
    out.push(button({ text: short.length ? `Payer l’étape : il manque ${short.join(", ")}` : "Payer l’étape", kind: "go", off: !!short.length && "il manque des choses", data: { pay: String(mon.id) }, press: () => (v.on.act({ type: "siteBring", id: mon.id }), v.redraw()) }));
  }
  return box(...out);
}

export const monumentTab = (v: GrowView): HTMLElement[] => monumentsHere(v).map(({ k, def }) => one(v, k, def));
