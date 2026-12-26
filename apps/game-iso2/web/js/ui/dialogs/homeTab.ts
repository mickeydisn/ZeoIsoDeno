/// <reference lib="dom" />
/** Who lives in a home: the beds, one row for each kind of inhabitant, who to send away. */
import { lacks } from "@iso-engine/game/cityNeeds.ts";
import { bedGroups } from "@iso-engine/game/dwellers.ts";
import { HOMELESS, lodgedAt } from "@iso-engine/game/homes.ts";
import type { Dweller } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { homeView } from "../../../../../../libs/web/gameUi/build/homeRows.ts";
import { DWELLER_NAMES, giftText } from "../../../../../../libs/web/gameUi/dwellerText.ts";
import { waitText } from "../../../../../../libs/web/gameUi/growthText.ts";
import { bar, line, note } from "./squares.ts";
import type { Win } from "./win.ts";

const capital = (t: string) => t[0].toUpperCase() + t.slice(1);
const LAST = "Dernier habitant : touche encore pour confirmer";

export function homeTab(v: Win): HTMLElement[] {
  const { s, rules, p, ui } = v, view = homeView(s, rules, p);
  if (!view) return [note("Personne ne peut vivre ici.")];
  const living = s.citizens.filter((z) => z.home === p.id && z.homeless === undefined);
  const groups = bedGroups(s, rules, p);
  const kinds = [...new Set([...groups.map((g) => g.kind), ...living.map((z) => z.lives?.kind ?? "villager")])] as Dweller[];
  const work = (id: number | null) => rules.builds.find((b) => b.id === s.placed.find((q) => q.id === id)?.build)?.name ?? "sans travail";
  const people = s.citizens.filter((z) => !z.robot).length;
  /** The village would be left empty: a second click on the same button. */
  const sure = (what: string, n: number, go: () => void) => () => {
    if (n >= people && ui.sure !== what) {
      ui.sure = what;
      return v.redraw();
    }
    ui.sure = null;
    go();
    v.redraw();
  };
  const rows = kinds.map((kind) => {
    const here = living.filter((z) => (z.lives?.kind ?? "villager") === kind), no = here.length ? lacks(s, rules, kind) : [];
    const age = groups.find((g) => g.kind === kind)?.age;
    const mood = !here.length ? "personne" : no.length ? `il manque ${no.join(", ")}` : "contents";
    const asked = ui.sure === kind;
    return h("div", { class: "i2-row", dataset: { dweller: kind } },
      h("span", { class: "grow" }, h("b", {}, capital(DWELLER_NAMES[kind][1])), h("small", {}, mood),
        age === undefined ? null : h("small", {}, `${giftText(rules, age)} quand ils sont contents`),
        here.length ? h("small", {}, here.map((z) => `${z.name} (${work(z.job)})`).join(", ")) : null,
        asked ? h("small", { class: "why", attrs: { role: "alert" } }, LAST) : null),
      h("b", { class: "n" }, String(here.length)),
      h("button", { type: "button", class: `i2-minus${asked ? " on" : ""}`, title: asked ? LAST : "Faire partir un habitant", attrs: { "aria-label": asked ? LAST : "Faire partir un habitant" }, disabled: !here.some((z) => !z.robot), onclick: sure(kind, 1, () => v.on.act({ type: "sendAway", id: p.id, kind, n: 1 })) }, "−"));
  });
  const bed = (n: number, label: string, said: string, off: boolean) => h("button", { type: "button", title: said, attrs: { "aria-label": said }, disabled: off, dataset: { beds: String(n) } }, label);
  const more = view.living - view.open, going = living.filter((z) => !z.robot).length;
  return [
    line("Lits occupés", `${view.living} / ${view.all}`),
    bar(view.all ? view.living / view.all : 0, "Lits occupés"),
    ...rows,
    note("Ceux qui partent vont dans un lit libre ailleurs, ou quittent le village."),
    h("div", { class: "i2-step" }, h("span", {}, "Lits ouverts"), bed(view.open - 1, "−", "Fermer un lit", view.open <= 0), h("b", {}, `${view.open} / ${view.all}`), bed(view.open + 1, "+", "Ouvrir un lit", view.open >= view.all)),
    h("button", {
      type: "button", class: "i2-go red empty", disabled: !view.open && !lodgedAt(s, p.id), title: "Fermer tous les lits et faire partir tout le monde : tu peux ensuite la démolir",
      onclick: sure("empty", going, () => {
        // the beds first: nobody takes them again
        v.on.set(p.id, { beds: 0 });
        if (going) v.on.act({ type: "sendAway", id: p.id, n: going });
      }),
    }, ui.sure === "empty" ? "Dernier habitant : touche encore pour confirmer" : "Vider la maison"),
    ...(view.empty ? [note(`Vider : ${view.empty.replace(/finir(a|ont) par partir/, (_, n) => n === "a" ? "quittera le village" : "quitteront le village")}.`, "bad")] : []),
    ...(more > 0 ? [note(`${more} de trop : ${more > 1 ? "ils déménagent" : "il déménage"}, ou ${more > 1 ? "restent" : "reste"} sans maison ${waitText(HOMELESS)} avant de partir.`, "bad")] : []),
  ];
}
