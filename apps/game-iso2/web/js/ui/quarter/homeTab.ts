/// <reference lib="dom" />
/** Who lives in a home: the beds, one line for each kind of inhabitant, who to send away. */
import { lacks } from "@iso-engine/game/towns/cityNeeds.ts";
import { bedGroups } from "@iso-engine/game/people/dwellers.ts";
import { evictions, HOMELESS, lodgedAt } from "@iso-engine/game/people/homes.ts";
import type { Dweller } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { homeView } from "../../../../../../libs/web/gameUi/build/homeRows.ts";
import { DWELLER_NAMES, giftText } from "../../../../../../libs/web/gameUi/messages/dwellerText.ts";
import { waitText } from "../../../../../../libs/web/gameUi/messages/growthText.ts";
import { apart, bar, button, cap, fold, grow, note, row, say, well } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { stepper } from "../parts/stepper.ts";
import type { Win } from "../parts/win.ts";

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
    const asked = ui.sure === kind, said = asked ? LAST : "Faire partir un habitant";
    return say([
      h("b", {}, `${cap(DWELLER_NAMES[kind][1])} : ${here.length}`),
      h("small", {}, mood),
      age === undefined ? null : h("small", {}, `${giftText(rules, age)} quand ils sont contents`),
      asked ? h("small", { class: "bad", attrs: { role: "alert" } }, LAST) : null,
    ], "", {
      data: { dweller: kind },
      actions: [button({ text: "Faire partir", mini: true, on: asked, title: said, attrs: { "aria-label": said }, data: { away: kind }, off: !here.some((z) => !z.robot) && "personne à faire partir", press: sure(kind, 1, () => v.on.act({ type: "sendAway", id: p.id, kind, n: 1 })) })],
    });
  });
  const more = view.living - view.open;
  const idle = living.filter((z) => z.job === null).length;
  return [
    apart(h("span", {}, "Lits occupés"), h("b", {}, `${view.living} / ${view.all}`)),
    bar(view.all ? view.living / view.all : 0, "Lits occupés"),
    ...rows,
    living.length ? fold(ui.names, "Qui habite ici", () => (ui.names = !ui.names, v.redraw()), grow("Qui habite ici"), h("small", {}, idle ? `${idle} sans travail` : "tous au travail")) : null,
    ui.names && living.length ? well(...living.map((z) => apart(z.name, h("small", {}, work(z.job))))) : null,
    note("Ceux qui partent vont dans un lit libre ailleurs, ou quittent le village."),
    // the clicks of the beds are read by the window (`data-beds`)
    stepper({
      name: "Lits ouverts", value: `${view.open} / ${view.all}`, said: ["Fermer un lit", "Ouvrir un lit"],
      less: view.open > 0 ? () => {} : null, more: view.open < view.all ? () => {} : null,
      data: (way) => ({ beds: String(view.open + (way === "less" ? -1 : 1)) }),
    }),
    ...(more > 0 ? [note(`${more} de trop : ${more > 1 ? "ils déménagent" : "il déménage"}, ou ${more > 1 ? "restent" : "reste"} sans maison ${waitText(HOMELESS)} avant de partir.`, "bad")] : []),
  ].filter((e) => e !== null);
}

/** « Vider la maison », where one takes down: a second click as soon as someone would leave the village. */
export function emptyHome(v: Win): HTMLElement[] {
  const { s, rules, p, ui } = v, view = homeView(s, rules, p);
  if (!view) return [];
  const going = s.citizens.filter((z) => z.home === p.id && z.homeless === undefined && !z.robot).length;
  const people = s.citizens.filter((z) => !z.robot).length;
  const out = view.open > 0 ? evictions(s, rules, p, 0).leave : 0, risky = out > 0 || going > 0 && going >= people;
  const asked = risky && ui.sure === "empty";
  const gone = out || going, leave = gone > 1 ? `${gone} habitants quitteront` : "1 habitant quittera";
  const empty = () => {
    if (risky && !asked) ui.sure = "empty";
    else {
      ui.sure = null;
      // the beds first: nobody takes them again
      v.on.set(p.id, { beds: 0 });
      if (going) v.on.act({ type: "sendAway", id: p.id, n: going });
    }
    v.redraw();
  };
  return [
    row(
      button({
        text: asked ? "Confirmer : vider la maison" : "Vider la maison", kind: "no", mini: true, data: { home: "empty" },
        title: "Fermer tous les lits et faire partir tout le monde : tu peux ensuite la démolir",
        off: !view.open && !lodgedAt(s, p.id) && "la maison est déjà vide", press: empty,
      }),
      asked ? button({ text: "Garder", mini: true, data: { home: "keep" }, press: () => (ui.sure = null, v.redraw()) }) : null),
    ...(asked ? [h("p", { class: "bad", attrs: { role: "alert" } }, `${leave} le village. Touche encore pour confirmer.`)] : []),
  ];
}
