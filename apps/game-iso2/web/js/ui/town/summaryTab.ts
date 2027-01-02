/// <reference lib="dom" />
/**
 * The tab "Résumé": the rank in one line, the town in four figures, the whole list of the troubles ("À régler"),
 * then "Ensuite" (next step, what the town asks, its feast, the age under way) and, folded, the bonuses kept.
 */
import { growthOf } from "@iso-engine/game/people/arrivals.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { growthLine, homelessLine } from "../../../../../../libs/web/gameUi/messages/growthText.ts";
import { icon } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { alertDetail } from "../../../../../../libs/web/gameUi/messages/alerts.ts";
import { type Trouble, troublesNow, urgent } from "../../../../../../libs/web/gameUi/messages/troubles.ts";
import { flowsNow } from "../../../../../../libs/web/gameUi/messages/flowsNow.ts";
import { repairOf } from "../../../../../../libs/web/gameUi/messages/repair.ts";
import { type LineAsks, troubleLines } from "../hud/troubleLines.ts";
import { button, cols, figure, fold, grow as wide, note, say, stack, title } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { ageView } from "../../../../../../libs/web/gameUi/research/ageModel.ts";
import { feteRows } from "../../../../../../libs/web/gameUi/build/sendPeople.ts";
import { showResearch } from "../../../../../../libs/web/gameUi/research/text.ts";
import { emit } from "../../../../../../libs/web/gameUi/events.ts";
import { keyName } from "../../../../../../libs/web/gameUi/games/settings.ts";
import { capsuleAsks } from "../../../../../../libs/web/gameUi/windows/ordersWindow.ts";
import { choiceArt } from "../story/choiceArt.ts";
import { ageBlock } from "./ageBlock.ts";
import { cityAsk, cityAskRow } from "./cityAsk.ts";
import { free, Keeper, num, type Town } from "./common.ts";
import { rankLine } from "./rankLine.ts";
import { type Action, nextSteps, rankView, townSummary } from "./model.ts";
import { townFigures } from "./peopleModel.ts";
import type { TownTabDef } from "./tabs.ts";

/** The bonuses of the finished monuments (those to choose are at the top of "À faire"). */
const keptBonuses = (s: GameState, rules: Rules) =>
  Object.entries(s.choices ?? {}).flatMap(([build, id]) => rules.builds.find((b) => b.id === build)?.choice?.find((o) => o.id === id) ?? []);

export function summaryTab(town: Town): TownTabDef {
  const keeper = new Keeper(), rank = stack(), top = stack(), age = stack(), kept = stack(), root = stack(rank, top, age, kept);
  /** The trouble whose buildings are shown, and the folds open. */
  let shown = "", waiting = false, bonuses = false, ranking = false;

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
    const more = town.has("habitants"), grow = growthOf(s, rules), growth = growthLine(s, rules, grow), mind = townFigures(s);
    // where to go for what stops the newcomers; no free bed or no home at all is already a trouble
    const at = grow.blocks.flatMap((b) => "id" in b ? [b.id] : [])[0], told = troubles.some((t) => t.code === "beds_full" || t.code === "homeless");
    const asks: LineAsks = { s, rules, say: say_, shown, show: (code) => (shown = code, town.again()), goTo: (id) => town.lookAt(id), send: (ids) => town.hooks.send(ids), again: () => town.again(), more: fixButton };
    const open = troubles.find((t) => t.code === shown), order = cityAsk(s), fete = feteRows(town.host());
    keeper.part(rank, [ranking, rankView(s, rules)], () => rankLine(s, rules, ranking, () => (ranking = !ranking, town.again()), (id) => town.build(id)));
    keeper.part(top, [capsuleAsks(s, rules).length, s.order?.id, sum, free(s), doing, more, growth, at, told, mind, order, fete.map((e) => e.textContent), waiting, shown, open && alertDetail(s, rules, say_, open), troubles.map((t) => [t.code, t.level, t.text, t.count, t.item, t.aside])], () => {
      const people = figure("Habitants", String(sum.total), `${sum.free} sans travail`);
      if (sum.know) people.title = `Savoir : ${num(sum.know)} leçon par minute`;
      const next = [
        ...doing.map((d, i) => say(d.text, "", { picture: icon("info"), actions: [d.action ? button({ text: d.action.label, mini: true, data: { k: `do:${i}` }, press: () => run(d.action!) }) : null] })),
        // while nothing is asked "À faire" says nothing of the capsule: its window is reached from here
        ...(s.order || capsuleAsks(s, rules).length ? [] : [button({ text: `Demandes de la capsule (${keyName("commandes")})`, kind: "link", data: { k: "capsule" }, press: () => emit("zeoiso-orders") })]),
        ...(order ? [cityAskRow(rules, order, (give) => (town.host().act({ type: "city", give }), town.again()))] : []),
        ...(fete.length ? [title("La fête"), ...fete] : []),
        ...(told || !growth.text ? [] : [say(growth.text, "", {
          actions: [
            at === undefined ? null : button({ text: "Voir", mini: true, data: { k: "grow" }, press: () => town.lookAt(at) }),
            more ? button({ text: "Voir les habitants", mini: true, data: { k: "people" }, press: () => town.show("habitants") }) : null,
          ],
        })]),
      ];
      return [
        cols(4,
          people,
          figure("Lits", String(sum.beds), sum.freeBeds ? `${sum.freeBeds} libres` : "aucun libre", sum.freeBeds ? "" : "gold"),
          figure("Humeur", mind.mood === null ? "–" : String(mind.mood), "sur 100"),
          figure("Trajet moyen", mind.trip || "–", mind.walk)),
        title(bad.length ? `À régler (${bad.length})` : "À régler"),
        ...(bad.length ? troubleLines(bad, asks) : [note("Rien ne presse.")]),
        ...(calm.length ? [fold(waiting, `En attente (${calm.length})`, () => (waiting = !waiting, town.again()), wide(`En attente (${calm.length})`)),
          ...(waiting ? troubleLines(calm, asks) : [])] : []),
        ...(aside.length ? [note("Mis de côté"), ...troubleLines(aside, asks)] : []),
        title("Ensuite"), ...next,
      ];
    });
    const send = town.hooks.act, first = doing[0]?.action;
    const same = first && ("research" in first ? first.research : "build" in first ? first.build : undefined);
    keeper.part(age, [ageView(s, rules), same], () => ageBlock(s, rules, ageView(s, rules), { build: (id) => town.build(id), shown: same ?? undefined, ...(send ? { send } : {}) }));
    const won = keptBonuses(s, rules), label = `Bonus gardés (${won.length})`;
    keeper.part(kept, [s.choices, bonuses], () => !won.length ? [] : [
      fold(bonuses, label, () => (bonuses = !bonuses, town.again()), wide(label)),
      ...(bonuses ? won.map((o) => say(o.name, o.text, { picture: choiceArt(o.id) })) : []),
    ]);
  }

  return { id: "apercu", label: "Résumé", body: () => (draw(), [root]) };
}
