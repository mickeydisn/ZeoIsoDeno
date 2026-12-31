/// <reference lib="dom" />
/**
 * The tab "Résumé": the town in four figures, the whole list of the troubles ("À régler"), what comes next, the totem,
 * the age, the next rank and, folded at the bottom, the bonuses kept.
 */
import { growthOf } from "@iso-engine/game/people/arrivals.ts";
import { removalWarning } from "@iso-engine/game/sites/move.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { growthLine, homelessLine } from "../../../../../../libs/web/gameUi/messages/growthText.ts";
import { icon } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { alertDetail } from "../../../../../../libs/web/gameUi/messages/alerts.ts";
import { type Trouble, troublesNow, urgent } from "../../../../../../libs/web/gameUi/messages/troubles.ts";
import { flowsNow } from "../../../../../../libs/web/gameUi/messages/flowsNow.ts";
import { repairOf } from "../../../../../../libs/web/gameUi/messages/repair.ts";
import { type LineAsks, troubleLines } from "../hud/troubleLines.ts";
import { bar, button, cols, figure, fold, grow as wide, note, row, say, stack, title } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { ageView } from "../../../../../../libs/web/gameUi/research/ageModel.ts";
import { ageProgress } from "../../../../../../libs/web/gameUi/research/ageProgress.ts";
import { showResearch } from "../../../../../../libs/web/gameUi/research/text.ts";
import { choiceArt } from "../story/choiceArt.ts";
import { free, Keeper, num, type Town } from "./common.ts";
import { type Action, nextSteps, rankView, townSummary } from "./model.ts";
import { townFigures } from "./peopleModel.ts";
import type { TownTabDef } from "./tabs.ts";

/** The bonuses of the finished monuments (those to choose are at the top of "À faire"). */
const keptBonuses = (s: GameState, rules: Rules) =>
  Object.entries(s.choices ?? {}).flatMap(([build, id]) => rules.builds.find((b) => b.id === build)?.choice?.find((o) => o.id === id) ?? []);

export function summaryTab(town: Town): TownTabDef {
  const keeper = new Keeper(), top = stack(), age = stack(), next = stack(), kept = stack(), root = stack(top, age, next, kept);
  /** The trouble whose buildings are shown, and the folds open. */
  let shown = "", waiting = false, bonuses = false;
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

  /** The button that repairs, beside the one every line has; not where there is nobody: that one sends people. */
  const fixButton = (t: Trouble): HTMLElement | null => {
    const { state: s, rules } = town.host(), id = (t.posts ?? t.ids)[0];
    const p = s.placed.find((q) => q.id === id), f = flowsNow(s, rules).buildings.find((q) => q.id === id);
    const r = !t.nobody && t.level !== "grey" && p && f ? repairOf(s, rules, f, p) : null;
    return r ? button({ text: r.label, mini: true, kind: "go", data: { k: `fix:${t.code}` }, press: () => town.repair(r) }) : null;
  };

  function draw(): void {
    const { state: s, rules } = town.host(), sum = townSummary(s, rules), say_ = town.hooks.say;
    const troubles = troublesNow(s, rules, say_), bad = urgent(troubles), calm = troubles.filter((t) => t.level === "grey" && !t.aside);
    const aside = troubles.filter((t) => t.aside), doing = nextSteps(s, rules, say_);
    const more = town.has("habitants"), grow = growthOf(s, rules), growth = growthLine(s, rules, grow), homeless = homelessLine(s), mind = townFigures(s);
    // where to go for what stops the newcomers
    const at = grow.blocks.flatMap((b) => "id" in b ? [b.id] : [])[0];
    const totem = s.placed.find((p) => p.built && rules.builds.find((b) => b.id === p.build)?.movable);
    const small = totem && totem.cells.length < 25, def = totem && rules.builds.find((b) => b.id === totem.build);
    const asks: LineAsks = { s, rules, say: say_, shown, show: (code) => (shown = code, town.again()), goTo: (id) => town.lookAt(id), send: (ids) => town.hooks.send(ids), again: () => town.again(), more: fixButton };
    const open = troubles.find((t) => t.code === shown);
    keeper.part(top, [sum, free(s), doing, more, growth, at, homeless, mind, totem?.id, small, waiting, shown, open && alertDetail(s, rules, say_, open), troubles.map((t) => [t.code, t.level, t.text, t.count, t.item, t.aside]), removing && totem && removalWarning(s, rules, totem)], () => [
      cols(4,
        figure("Habitants", String(sum.total), `${sum.free} sans travail`),
        figure("Lits", String(sum.beds), sum.freeBeds ? `${sum.freeBeds} libres` : "aucun libre", sum.freeBeds ? "" : "gold"),
        figure("Humeur", mind.mood === null ? "–" : String(mind.mood), "sur 100"),
        figure("Trajet moyen", mind.trip || "–", mind.walk)),
      say(growth.text, troubles.some((t) => t.code === "homeless") ? "" : homeless ?? "", {
        actions: [
          at === undefined ? null : button({ text: "Y aller", mini: true, data: { k: "grow" }, press: () => town.lookAt(at) }),
          more ? button({ text: "Voir les habitants", mini: true, data: { k: "people" }, press: () => town.show("habitants") }) : null,
        ],
      }),
      sum.know ? note(`Savoir : ${num(sum.know)} leçon par minute.`) : null,
      title(bad.length ? `À régler (${bad.length})` : "À régler"),
      ...(bad.length ? troubleLines(bad, asks) : [note("Rien ne presse.")]),
      ...(calm.length ? [fold(waiting, `En attente (${calm.length})`, () => (waiting = !waiting, town.again()), wide(`En attente (${calm.length})`)),
        ...(waiting ? troubleLines(calm, asks) : [])] : []),
      ...(aside.length ? [note("Mis de côté"), ...troubleLines(aside, asks)] : []),
      ...(doing.length ? [title("Ensuite"), ...doing.map((d, i) => say(d.text, "", { picture: icon("info"), actions: [d.action ? button({ text: d.action.label, mini: true, data: { k: `do:${i}` }, press: () => run(d.action!) }) : null] }))] : []),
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
    const won = keptBonuses(s, rules), label = `Bonus gardés (${won.length})`;
    keeper.part(kept, [s.choices, bonuses], () => !won.length ? [] : [
      fold(bonuses, label, () => (bonuses = !bonuses, town.again()), wide(label)),
      ...(bonuses ? won.map((o) => say(o.name, o.text, { picture: choiceArt(o.id) })) : []),
    ]);
  }

  return { id: "apercu", label: "Résumé", body: () => (draw(), [root]) };
}
