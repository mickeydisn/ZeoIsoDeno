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
import { nameOf } from "@iso-engine/game/rules.ts";
import { siteStatus } from "@iso-engine/game/siteStatus.ts";
import { scaleCost } from "@iso-engine/game/difficulty.ts";
import type { GrowKind } from "@iso-engine/game/growTypes.ts";
import type { BuildDef, Stack } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { buildPicture } from "../../../../../../libs/web/gameUi/buildPictures.ts";
import { iconUrl } from "../../../../../../libs/web/itemIcons.ts";
import { picture } from "../icons.ts";
import { choiceArt, showChoice } from "./choiceArt.ts";
import { addUnit } from "./growOrder.ts";
import type { GrowView } from "./growView.ts";
import { closedReason } from "./quarterModel.ts";

const many = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;
const PERSON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4.5" fill="#ffd9a8"/><path d="M4 22c0-6 4-8 8-8s8 2 8 8z" fill="#6aa7e8"/></svg>';

/** The monuments of this quarter: each block with its build. */
export function monumentsHere(v: Pick<GrowView, "g" | "rules">): { k: GrowKind; def: BuildDef }[] {
  return v.g.kinds.flatMap((k) => {
    const def = k.role === "monument" ? v.rules.builds.find((b) => b.id === k.gives?.work?.build) : undefined;
    return def?.stages?.length ? [{ k, def }] : [];
  });
}

function material(url: HTMLElement, name: string, have: number, need: number): HTMLElement {
  return h("div", {}, url, h("span", {}, name), h("b", { class: have >= need ? "ok" : "no" }, `${Math.min(have, need)} / ${need}`));
}

function one(v: GrowView, k: GrowKind, def: BuildDef): HTMLElement {
  const { s, rules } = v, stages = def.stages!, n = stages.length;
  const mon = s.placed.find((q) => q.build === def.id), ordered = v.units.some((u) => u.kind === k.id) || v.p.grow!.done.some((u) => u.kind === k.id);
  const done = stagesDone(s, rules, def.id), complete = !!mon?.built;
  const now = Math.min(done, n - 1), stage = stages[now];
  const after = def.ageUp !== undefined ? `Le monument fini ouvre l’âge ${def.ageUp}${def.choice?.length ? " et donne un bonus à choisir" : ""}.` : def.choice?.length ? "Le monument fini donne un bonus à choisir." : "";

  const hero = h("div", { class: "i2-q-hero" }, picture(buildPicture(def, s.age)),
    h("div", {}, h("b", {}, def.name), h("small", {}, complete ? "Le monument est fini." : after),
      h("span", { class: "i2-fill" }, h("i", { style: { width: `${Math.round((complete ? 1 : mon?.progress ?? 0) * 100)}%` } })),
      h("small", {}, complete ? `${many(n, "étape")} sur ${n}` : `Étape ${now + 1} sur ${n}`)));
  const list = h("div", { class: "i2-q-stages" }, ...stages.map((st, i) => h("div", { class: i < done || complete ? "done" : i === now ? "now" : "" },
    h("b", {}, `${i < done || complete ? "✓ " : ""}${st.name}`),
    h("small", {}, i < done || complete ? st.families ? `${many(st.families, "habitant")} sont venus` : "Terminée" : st.people ? `Demande ${many(st.people, "habitant")}` : "À venir"))));
  const out: (HTMLElement | null)[] = [hero, h("h3", {}, "Les étapes"), list];

  if (complete) {
    const kept = def.choice?.find((o) => o.id === s.choices?.[def.id]);
    if (kept) out.push(h("h3", {}, "Le bonus gardé"), h("div", { class: "i2-q-kept" }, choiceArt(kept.id), h("span", {}, h("b", {}, kept.name), h("small", {}, kept.text))));
    else if (openChoices(s, rules).some((c) => c.build === def.id)) out.push(h("button", { type: "button", class: "i2-q-go", dataset: { choose: def.id }, onclick: () => showChoice(def.id) }, "Choisir le bonus"));
    return h("div", { class: "i2-q-monument", dataset: { kind: k.id } }, ...out);
  }

  const paying = !mon || waitingStage(def, mon);
  const st = mon ? siteStatus(s, rules, mon) : null;
  const stocks = (id: string) => count(s.inventory, id) + s.placed.filter((q) => q.built && rules.builds.find((b) => b.id === q.build)?.role === "depot").reduce((a, q) => a + amountOf(q.store, id), 0);
  const asked: (Stack & { have: number })[] = !paying ? []
    : st ? st.materials.map((m) => ({ id: m.id, n: m.need, have: m.inBag + m.inReserves }))
    : scaleCost(stages[0].cost, priceFactor(s, rules)).map((c) => ({ ...c, have: stocks(c.id) }));
  const people = stage.people ?? 0;
  const person = h("i", { class: "person" });
  person.innerHTML = PERSON;
  if (!paying) out.push(h("p", { class: "i2-q-info" }, `Tout est payé : les habitants bâtissent (${Math.round(mon!.progress * 100)} %).`));
  else if (ordered && !mon) out.push(h("p", { class: "i2-q-info" }, "Commandé : les porteurs apportent les matériaux."));
  else {
    out.push(h("h3", {}, `Pour : ${stage.name}`), h("div", { class: "i2-q-mats" },
      ...asked.map((c) => material(h("i", { style: { "background-image": `url(${iconUrl(c.id)})` } }), nameOf(rules, c.id), c.have, c.n)),
      people ? material(person, "Habitants", s.citizens.length, people) : null));
  }

  // what this stage brings once finished
  const opens = rules.unlocks.filter((u) => u.stage?.build === def.id && u.stage.n === now + 1);
  const gifts: [string, string][] = [];
  if (stage.families) gifts.push([`${many(stage.families, "habitant")} arrivent`, "s’ils ont un lit"]);
  if (opens.length) gifts.push([`${many(opens.length, "recherche")} s’ouvrent`, `${opens.slice(0, 3).map((u) => u.name).join(", ")}${opens.length > 3 ? "…" : ""}`]);
  if (now === n - 1 && def.ageUp !== undefined) gifts.push([`L’âge ${def.ageUp} s’ouvre`, rules.ages.find((a) => a.id === def.ageUp)?.name ?? ""]);
  if (now === n - 1 && def.choice?.length) gifts.push(["Un bonus à choisir", "gardé toute la partie"]);
  if (gifts.length) out.push(h("h3", {}, "Quand l’étape est finie"), h("div", { class: "i2-q-gifts" }, ...gifts.map(([a, b]) => h("div", {}, a, h("small", {}, b)))));

  if (!mon && !ordered) {
    const why = closedReason(v, k), no = why?.text ?? v.blocked.get(k.id);
    out.push(h("button", {
      type: "button", class: "i2-q-go", disabled: !!no && !why?.study || v.starting, dataset: why?.study ? { study: why.study } : { order: k.id },
      ...(why?.study ? {} : { onclick: () => v.on.act({ type: "growOrder", id: v.p.id, units: addUnit(v.units, k.id) }) }),
    }, no ? `Commander : ${no}` : `Commander : ${k.name}`));
  } else if (mon && paying && st) {
    const short = st.short.map((x) => `${nameOf(rules, x.id)} ×${x.n}`);
    const missing = peopleShort(s, def, mon);
    if (missing) short.push(many(missing.need - missing.have, "habitant"));
    out.push(h("button", { type: "button", class: "i2-q-go", disabled: !!short.length, dataset: { pay: String(mon.id) }, onclick: () => (v.on.act({ type: "siteBring", id: mon.id }), v.redraw()) },
      short.length ? `Payer l’étape : il manque ${short.join(", ")}` : "Payer l’étape"));
  }
  return h("div", { class: "i2-q-monument", dataset: { kind: k.id } }, ...out);
}

export const monumentTab = (v: GrowView): HTMLElement[] => monumentsHere(v).map(({ k, def }) => one(v, k, def));
