/// <reference lib="dom" />
/**
 * One row for each work part of a composed building: its picture, its state and pace, what it takes and makes, its
 * people, its switch and place in line, its recipes and its limits.
 */
import { zoneAt } from "@iso-engine/game/zones.ts";
import { isOff, placesOf, wantedOf } from "@iso-engine/game/conf.ts";
import { extractorOf, levelSpeed, planterOf } from "@iso-engine/game/levels.ts";
import { nameOf, say } from "@iso-engine/game/rules.ts";
import { intakeOf } from "@iso-engine/game/tableWork.ts";
import type { Placed } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { beastRows, buildingExtras } from "../../../../../../libs/web/gameUi/build/buildingExtras.ts";
import { flowsNow } from "../../../../../../libs/web/gameUi/flowsNow.ts";
import { kindColor } from "../../../../../../libs/web/gameUi/growZones.ts";
import { repairOf, runFix, shortWhy } from "../../../../../../libs/web/gameUi/repair.ts";
import { buildPicture } from "../buildPictures.ts";
import { picture } from "../icons.ts";
import { type GrowView, man } from "./growView.ts";
import { limits } from "./limits.ts";
import { square, squares } from "./squares.ts";
import { canStop, priorityButton, recipeSquares, runSwitch } from "./workControls.ts";

function crew(v: GrowView, q: Placed): HTMLElement {
  const def = v.rules.builds.find((b) => b.id === q.build)!, places = placesOf(def, q), off = isOff(q);
  const here = v.s.citizens.filter((z) => z.job === q.id && !z.stuck), wanted = wantedOf(def, q), color = kindColor(v.g, q.part!.kind);
  return h("div", { class: "i2-grow-crew" }, ...Array.from({ length: places }, (_, i) => {
    const k = i + 1, title = k === wanted ? "Un de moins" : `${k} au travail${k > places - (q.part!.hands ?? 0) ? ", dans une halle" : ""}`;
    const el = h("button", { type: "button", title, attrs: { "aria-label": title, "aria-pressed": String(k <= wanted) }, dataset: { do: `crew:${k}` } },
      man(k <= Math.max(wanted, here.length) ? color : null, "", k > here.length && k <= wanted ? "coming" : ""));
    el.disabled = off;
    return el;
  }));
}

/** What goes in and what comes out, in squares: a click pours it from the bag, or takes it. */
function goods(v: GrowView, q: Placed): HTMLElement[] {
  const def = v.rules.builds.find((b) => b.id === q.build)!;
  // a table: the materials of every recipe it makes
  const w = intakeOf(v.rules, q);
  const held = (list: { id: string; n: number }[], id: string) => list.find((x) => x.id === id)?.n ?? 0;
  const inputs = (w?.in ?? []).map((i) => {
    const have = held(q.input, i.id), cap = w!.caps?.[i.id] ?? w!.inCap, bag = v.s.inventory.slots.some((x) => x?.id === i.id);
    return square({ id: i.id, n: have, title: `${nameOf(v.rules, i.id)} : ${have} / ${cap}${bag ? " : poser du sac" : ""}`, cls: `in${have < i.n ? " short" : ""}`, disabled: !bag, data: { pour: i.id } });
  });
  // what it makes, and anything else it holds
  const made = [...new Set([...(def.tableOf ? [] : def.workshop?.out.map((o) => o.id) ?? (def.extractor ? [def.extractor.item] : [])), ...q.store.filter((x) => x.n > 0).map((x) => x.id)])];
  const outputs = made.map((id) => {
    const have = held(q.store, id);
    return square({ id, n: have, title: have ? `Prendre : ${nameOf(v.rules, id)} (${have})` : nameOf(v.rules, id), disabled: !have, data: { empty: id } });
  });
  if (!inputs.length && !outputs.length) return [];
  return [squares([...inputs, ...(inputs.length && outputs.length ? [h("span", { class: "i2-arrow" }, "→")] : []), ...outputs], 0, "small")];
}

/** The pace, and what is wrong with the button that repairs it. */
function state(v: GrowView, q: Placed): HTMLElement[] {
  const def = v.rules.builds.find((b) => b.id === q.build)!, f = flowsNow(v.s, v.rules).buildings.find((b) => b.id === q.id);
  const ex = extractorOf(def, q) ?? planterOf(def, q), speed = levelSpeed(def, q), off = isOff(q), kind = v.g.kinds.find((k) => k.id === q.part!.kind);
  const pace = off ? "Arrêté" : [
    ...(def.workshop || def.extractor ? [`${f?.producedPerMin ?? 0}/min`] : []),
    ...(ex ? [zoneAt(v.s, v.rules, q)?.tiles ? "sur ses plantations" : `à ${ex.radius} tuiles`] : []),
    ...(!def.workshop && !def.extractor && !ex ? [kind?.text ?? def.name] : []),
  ].join(" · ");
  const out: HTMLElement[] = [h("small", { title: speed > 1 ? `${pace} (vitesse +${Math.round((speed - 1) * 100)} %)` : pace }, pace)];
  if (off) return out;
  const nobody = q.conf?.crew === 0 && placesOf(def, q) > 0, why = nobody ? null : f?.why;
  if (nobody) out.push(h("small", { class: "why" }, "Personne n'y travaille"));
  else if (why) {
    const full = say(v.rules, why.code, why.vars), calm = why.code === "enough_stock";
    // a limit reached is what was asked: said calmly
    out.push(h("small", { class: calm ? "" : "why", title: full }, calm ? full : shortWhy(v.rules, def, f!)));
    const repair = calm ? null : repairOf(v.s, v.rules, f!, q);
    if (repair) {
      out.push(h("button", { type: "button", class: "i2-fix", title: repair.label, onclick: () => {
        runFix(repair.fix, v.on);
        // what is now in hand is used on the ground: the window leaves the way
        if (repair.fix.do === "build" || repair.fix.do === "path") v.close();
      } }, repair.label));
    }
  }
  return out;
}

/** `tools`: a school or a relay, not set here: only on, off and the priority, in small buttons. */
export function partRow(v: GrowView, q: Placed, tools = false): HTMLElement {
  const def = v.rules.builds.find((b) => b.id === q.build)!, id = q.part!.kind, off = isOff(q), run = off ? "Reprendre" : "Arrêter";
  const act = (a: Parameters<GrowView["on"]["act"]>[0]) => v.on.act(a);
  const extra = [...beastRows(v.s, v.rules, q, act), ...buildingExtras(v.s, v.rules, q, act).filter((e) => !e.classList.contains("bx-level") && !e.dataset.change)];
  const name = v.g.kinds.find((k) => k.id === id)?.name ?? def.name;
  const buttons = !tools ? [] : [
    h("button", { type: "button", class: `i2-grow-run${off ? " off" : ""}`, title: run, attrs: { "aria-label": run }, dataset: { set: off ? "off:0" : "off:1" } }),
    priorityButton(v, q),
  ];
  return h("div", { class: `i2-grow-part${off ? " off" : ""}`, dataset: { part: String(q.id), kind: id } },
    h("div", { class: `i2-grow-row${v.picked === id ? " on" : ""}`, dataset: { kind: id }, style: { "--edge": kindColor(v.g, id) } },
      picture(buildPicture(def, v.s.age)),
      h("div", { class: "i2-grow-name" }, h("b", {}, name, q.part!.n > 1 ? h("em", {}, ` ×${q.part!.n}`) : null), ...state(v, q)),
      ...(tools
        ? [crew(v, q), h("div", { class: "i2-grow-tools" }, ...buttons)]
        : [h("div", { class: "i2-grow-side" },
          h("div", { class: "i2-run-line" }, canStop(v, q) ? runSwitch(q, name) : null, priorityButton(v, q)), crew(v, q))]),
      ...recipeSquares(v, q),
      ...goods(v, q),
      ...(tools ? [] : limits(v, q)),
      ...(extra.length ? [h("div", { class: "iso-skin i2-grow-extra" }, ...extra)] : [])));
}
