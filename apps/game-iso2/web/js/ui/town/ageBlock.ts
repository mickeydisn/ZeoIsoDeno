/// <reference lib="dom" />
/**
 * The age under way, whole, in "Résumé" (the research building only links here): one bar, the goods that lack as
 * squares, the researches left, the monument, and one button for the next step.
 */
import { ageGoal } from "@iso-engine/game/goals/ageGoal.ts";
import { monumentsOf, nameOf } from "@iso-engine/game/rules/lookup.ts";
import type { Action, GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { square, squares } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { apart, bar, bareButton, button, note, row, say, stack, title } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { type Act, type AgeView, makerOf, monumentSays, researchSays } from "../../../../../../libs/web/gameUi/research/ageModel.ts";
import { fromText, placeText, showMonument, showResearch } from "../../../../../../libs/web/gameUi/research/text.ts";

export interface AgeAsks {
  build(id: string): void;
  /** The game's actions; without it, a research is chosen in its window. */
  send?(action: Action): void;
  /** A research or a building "Ensuite" already has a button for. */
  shown?: string;
}

function run(on: AgeAsks, a: Act): void {
  if (a.do === "build") on.build(a.id);
  else if (a.do === "monument") showMonument(a.id);
  else if (a.do === "open" || !on.send) showResearch(a.id);
  else on.send({ type: a.do === "start" ? "research" : "study", unlock: a.id });
}

export function ageBlock(s: GameState, rules: Rules, v: AgeView | null, on: AgeAsks): HTMLElement[] {
  if (!v) return [note("Le dernier âge est atteint.")];
  const g = v.goal, m = g.monument, done = v.steps.filter((c) => c === "on").length;
  const goods = g.resources.filter((i) => i.have < i.need).map((i) => {
    const maker = makerOf(s, rules, i), from = fromText(i);
    return square({ id: i.id, title: `${nameOf(rules, i.id)} : ${i.have} sur ${i.need}${from ? ` · ${from}` : ""}`, n: `${i.have}/${i.need}`, cls: "short", data: { from: i.id }, ...(maker ? { press: () => run(on, maker.act) } : {}) });
  });
  const todo = g.researches.filter((r) => r.state !== "done"), now = todo.filter((r) => r.state !== "waiting"), later = todo.length - now.length;
  const researches = now.map((r) => apart(bareButton({ class: "age-open", dataset: { k: `sv:row:${r.name}`, research: r.id }, onclick: () => showResearch(r.id) }, h("b", {}, r.name)), h("small", {}, researchSays(r))));
  // a monument with something to press that the next step does not already do
  const all = [g, ...monumentsOf(rules, s.age + 1).filter((b) => b.id !== m.id).map((b) => ageGoal(s, rules, b)!)];
  const monuments = all.flatMap((one) => {
    const x = one.monument, see = x.block?.id !== undefined, place = !x.block && !x.stage && x.place.ok;
    if (x.state === "done" || x.state === "closed" || !(see || place) || v.next.act?.id === x.id) return [];
    const press = see ? () => showMonument(x.id) : () => on.build(x.id);
    return [say(x.name, see ? monumentSays(s, rules, one) : placeText(one), { actions: [button({ text: see ? "Voir" : "Poser le monument", kind: "go", mini: true, data: { monument: x.id, k: `sv:monument:${x.id}` }, press })] })];
  });
  const next = v.next, act = next.act && next.act.id !== on.shown ? next.act : undefined;
  return [
    h("section", { class: "age-full ui-stack" },
      apart(title(v.title.replace("→ Âge ", "→ ")), h("small", {}, v.name)),
      row(bar(done / v.steps.length, "Avancement de l’âge"), h("b", { class: "ui-num" }, `${done} / ${v.steps.length}`)),
      note(`Recherches ${v.researches.done} / ${v.researches.all} · Ressources ${v.resources.met} / ${v.resources.all} · Monument : ${v.monument.toLowerCase()}`),
      ...(goods.length ? [squares(goods, { across: "line" })] : []),
      stack(...researches, ...(later ? [note(later === 1 ? "Puis 1 autre recherche." : `Puis ${later} autres recherches.`)] : []), ...monuments),
      ...(act ? [say(next.title, next.sub, { actions: [button({ text: act.label, kind: act.do === "open" ? undefined : "go", data: { act: act.do, id: act.id, k: `sv:act:${act.id}` }, press: () => run(on, act) })] })] : [])),
  ];
}
