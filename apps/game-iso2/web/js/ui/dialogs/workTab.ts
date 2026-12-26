/// <reference lib="dom" />
/** A single workshop, post or relay: is it working and how it is set, what goes in and out, its people as little persons. */
import { askedOf, crewFactor, placesOf, wantedOf } from "@iso-engine/game/conf.ts";
import { flows } from "@iso-engine/game/flows.ts";
import { nameOf, say } from "@iso-engine/game/rules.ts";
import { intakeOf } from "@iso-engine/game/tableWork.ts";
import { GRADE_NAMES, gradeOf } from "@iso-engine/game/skills.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { cycleOf, promised, statusLine, whyNobody } from "../../../../../../libs/web/gameUi/machine.ts";
import { repairOf, runFix } from "../../../../../../libs/web/gameUi/repair.ts";
import { keyName } from "../../../../../../libs/web/gameUi/settings.ts";
import { crewClick } from "./growOrder.ts";
import { man } from "./growView.ts";
import { limits } from "./limits.ts";
import { bar, line, note, square, squares, title } from "./squares.ts";
import type { Win } from "./win.ts";
import { canStop, priorityButton, recipeSquares, runSwitch } from "./workControls.ts";

export function workTab(v: Win, lines: HTMLElement[] = []): HTMLElement[] {
  const { s, rules, p, def } = v, w = def.workshop, f = flows(s, rules).buildings.find((b) => b.id === p.id)!;
  const people = s.citizens.filter((z) => z.job === p.id);
  const have = (list: { id: string; n: number }[], id: string) => list.find((x) => x.id === id)?.n ?? 0;
  // a table: the materials of every recipe it makes
  const takes = intakeOf(rules, p);
  const inputs = (takes?.in ?? []).map((i) => {
    const n = have(p.input, i.id), cap = takes!.caps?.[i.id] ?? takes!.inCap, bag = s.inventory.slots.some((x) => x?.id === i.id);
    return square({ id: i.id, n: `${n}/${cap}`, title: `${nameOf(rules, i.id)} : ${n} / ${cap}${bag ? " : poser du sac" : ""}`, cls: `in${n < i.n ? " short" : ""}`, disabled: !bag, data: { pour: i.id } });
  });
  const made = [...new Set([...(w?.out.map((o) => o.id) ?? (def.extractor ? [def.extractor.item] : [])), ...p.store.filter((x) => x.n > 0).map((x) => x.id)])];
  const outputs = made.map((id) => {
    const n = have(p.store, id);
    return square({ id, n: w && w.out.some((o) => o.id === id) ? `${n}/${w.outCap}` : n, title: n ? `Prendre : ${nameOf(rules, id)} (${n})` : nameOf(rules, id), disabled: !n, data: { empty: id } });
  });
  const places = placesOf(def, p), wanted = wantedOf(def, p), here = people.filter((z) => !z.stuck).length;
  const crew = places ? [
    title("Au travail", h("small", {}, `${wanted} / ${places}`)),
    h("div", { class: "i2-grow-crew big" }, ...Array.from({ length: places }, (_, i) => {
      const k = i + 1, said = k === wanted ? "Un de moins" : `${k} au travail`;
      return h("button", { type: "button", title: said, attrs: { "aria-label": said, "aria-pressed": String(k <= wanted) }, dataset: { crew: String(crewClick(wanted, k)) } },
        man(k <= Math.max(wanted, here) ? "var(--i2-green-light)" : null, "", k > here && k <= wanted ? "coming" : ""));
    })),
  ] : [];
  const asked = askedOf(rules, def, p, people.length), speed = w ? crewFactor(Math.max(1, asked)) : Math.max(1, asked);
  const most = Math.round((promised(s, rules, def)[0]?.n ?? 0) * speed * 10) / 10;
  const repair = repairOf(s, rules, f, p), enough = limits(v, p);
  return [
    h("div", { class: "i2-work-head" },
      h("div", { class: "iso-skin i2-building" }, statusLine(s, rules, v.say, p)),
      canStop(v, p) ? runSwitch(p, def.name) : null,
      priorityButton(v, p)),
    ...recipeSquares(v, p),
    ...(lines.length ? [h("div", { class: "iso-skin i2-building" }, ...lines)] : []),
    ...(inputs.length || outputs.length ? [squares([...inputs, ...(inputs.length && outputs.length ? [h("span", { class: "i2-arrow" }, "→")] : []), ...outputs], 0)] : []),
    ...(w ? [h("div", { class: "i2-fill", attrs: { "aria-label": `Fournée de ${w.seconds} s` } }, h("i", { dataset: { cycle: "1" }, style: { width: `${cycleOf(rules, p) * 100}%` } }))] : []),
    ...enough,
    ...(f.why ? [note(say(rules, f.why.code, f.why.vars))] : []),
    ...(repair ? [h("button", { type: "button", class: "i2-go", onclick: () => {
      runFix(repair.fix, v.on);
      // what is now in hand is used on the ground: the window leaves the way
      if (repair.fix.do === "build" || repair.fix.do === "path") v.close();
    } }, repair.label)] : []),
    ...crew,
    ...(people.length < wanted && people.length ? [note(whyNobody(s, rules))] : []),
    ...people.map((z) => h("div", { class: "i2-row" }, h("span", { class: "grow" }, h("b", {}, z.name), h("small", {}, `${GRADE_NAMES[gradeOf(z, p.build)]} · ${z.why ? say(rules, z.why.code, z.why.vars) : z.carry?.n ? v.say("ui_carries", { n: z.carry.n, item: nameOf(rules, z.carry.id) }) : v.say(z.phase === "toPost" ? "ui_on_way" : "ui_at_work")}`)))),
    ...(places && people.length < wanted ? [note(v.say(s.citizens.length ? "ui_waiting" : "ui_nobody"))] : []),
    ...(most ? [line("Cadence", `${f.producedPerMin.toLocaleString("fr-FR")} sur ${most.toLocaleString("fr-FR")} par minute`), bar(f.producedPerMin / most, "Cadence")] : []),
    // how to copy these settings to another building
    ...(enough.length || places ? [note(`${keyName("copier")} : copier les réglages · ${keyName("coller")} : les coller`)] : []),
  ];
}
