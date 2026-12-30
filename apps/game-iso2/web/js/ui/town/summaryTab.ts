/// <reference lib="dom" />
/** The tab "Résumé": the town in four figures, what to do now, the totem, the age and the next rank. */
import { growthOf } from "@iso-engine/game/people/arrivals.ts";
import { openChoices } from "@iso-engine/game/goals/choices.ts";
import { removalWarning } from "@iso-engine/game/sites/move.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { growthLine, homelessLine } from "../../../../../../libs/web/gameUi/messages/growthText.ts";
import { icon } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { bar, button, cols, figure, note, row, say, stack, title } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { ageView } from "../../../../../../libs/web/gameUi/research/ageModel.ts";
import { ageProgress } from "../../../../../../libs/web/gameUi/research/ageProgress.ts";
import { showResearch } from "../../../../../../libs/web/gameUi/research/text.ts";
import { choiceArt, showChoice } from "../dialogs/choiceArt.ts";
import { free, Keeper, num, type Town } from "./common.ts";
import { type Action, doingNow, rankView, townSummary } from "./model.ts";
import { townFigures } from "./peopleModel.ts";
import type { TownTabDef } from "./tabs.ts";

/** The bonuses of the finished monuments, and those still to choose. */
function keptBonuses(s: GameState, rules: Rules): HTMLElement[] {
  const kept = Object.entries(s.choices ?? {}).flatMap(([build, id]) => rules.builds.find((b) => b.id === build)?.choice?.find((o) => o.id === id) ?? []);
  const open = openChoices(s, rules);
  if (!kept.length && !open.length) return [];
  return [
    title("Bonus gardés"),
    ...kept.map((o) => say(o.name, o.text, { picture: choiceArt(o.id) })),
    ...open.map((c) => button({ text: `${c.name} : choisir le bonus`, kind: "go", data: { k: `choice:${c.build}` }, press: () => showChoice(c.build) })),
  ];
}

export function summaryTab(town: Town): TownTabDef {
  const keeper = new Keeper(), top = stack(), age = stack(), next = stack(), root = stack(top, age, next);
  /** "Supprimer" was clicked once. */
  let removing = false;

  /** The first click asks, the second takes it down; null: it is kept. */
  const removeTotem = (id: number | null) => {
    const sure = removing && id !== null;
    removing = !removing && id !== null;
    if (sure) {
      town.hooks.close();
      town.hooks.remove(id!);
    } else town.again();
  };
  const run = (a: Action) => {
    if ("fix" in a) town.repair(a);
    else if ("look" in a) town.lookAt(a.look);
    else if ("research" in a) showResearch(a.research);
    else if ("build" in a) town.build(a.build);
    else town.hooks.open(a.open);
  };

  function draw(): void {
    const { state: s, rules } = town.host(), sum = townSummary(s, rules), doing = doingNow(s, rules, town.hooks.say);
    const more = town.has("habitants"), grow = growthOf(s, rules), growth = growthLine(s, rules, grow), homeless = homelessLine(s), mind = townFigures(s);
    // where to go for what stops the newcomers
    const at = grow.blocks.flatMap((b) => "id" in b ? [b.id] : [])[0];
    const totem = s.placed.find((p) => p.built && rules.builds.find((b) => b.id === p.build)?.movable);
    const small = totem && totem.cells.length < 25, def = totem && rules.builds.find((b) => b.id === totem.build);
    keeper.part(top, [sum, free(s), doing, more, growth, at, homeless, mind, totem?.id, small, s.choices, openChoices(s, rules).length, removing && totem && removalWarning(s, rules, totem)], () => [
      cols(4,
        figure("Habitants", String(sum.total), `${sum.free} sans travail`),
        figure("Lits", String(sum.beds), sum.freeBeds ? `${sum.freeBeds} libres` : "aucun libre", sum.freeBeds ? "" : "gold"),
        figure("Humeur", mind.mood === null ? "–" : String(mind.mood), "sur 100"),
        figure("Trajet moyen", mind.trip || "–", mind.walk)),
      say(growth.text, doing.some((d) => d.text === homeless) ? "" : homeless ?? "", {
        actions: [
          at === undefined ? null : button({ text: "Y aller", mini: true, data: { k: "grow" }, press: () => town.lookAt(at) }),
          more ? button({ text: "Voir les habitants", mini: true, data: { k: "people" }, press: () => town.show("habitants") }) : null,
        ],
      }),
      sum.know ? note(`Savoir : ${num(sum.know)} leçon par minute.`) : null,
      title("À régler"),
      ...(doing.length ? doing.map((d, i) => say(d.text, "", { picture: icon(d.bad ? "warn" : "info"), actions: [d.action ? button({ text: d.action.label, mini: true, kind: d.bad ? "go" : undefined, data: { k: `do:${i}` }, press: () => run(d.action!) }) : null] }))
        : [note("Rien ne presse.")]),
      ...keptBonuses(s, rules),
      totem ? row(
        button({ text: "Déplacer le totem", data: { k: "move" }, press: () => (town.hooks.close(), town.hooks.move(totem.id)) }),
        def?.removable ? button({ text: removing ? "Confirmer la suppression" : "Supprimer le totem", kind: "no", data: { k: "remove" }, press: () => removeTotem(totem.id) }) : null,
        removing ? button({ text: "Garder", data: { k: "keep" }, press: () => removeTotem(null) }) : null,
        small && !removing ? note("Déplace-le pour avoir la grande place.") : null) : null,
      totem && removing ? note(removalWarning(s, rules, totem) ?? "", "bad") : null,
    ]);
    const send = town.hooks.act;
    keeper.part(age, ageView(s, rules), () => [ageProgress(s, rules, "full", { open: showResearch, build: (id) => town.build(id), ...(send ? { send } : {}) })]);
    const r = rankView(s, rules), ask = r.asks.find((a) => a.have < a.need) ?? r.asks[0];
    keeper.part(next, [r.next?.name, ask], () => r.next && ask ? [
      title(`Prochain rang : ${r.next.name}`),
      say([h("b", {}, ask.ask.text), bar(ask.need ? ask.have / ask.need : 1, ask.ask.text)], "", { actions: [h("b", {}, `${ask.have} / ${ask.need}`), button({ text: "Voir", mini: true, data: { k: "rank" }, press: () => town.show("rang") })] }),
    ] : []);
  }

  return { id: "apercu", label: "Résumé", body: () => (draw(), [root]) };
}
