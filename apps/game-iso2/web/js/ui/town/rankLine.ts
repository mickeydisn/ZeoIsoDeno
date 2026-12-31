/// <reference lib="dom" />
/** The rank, one line at the top of "Résumé"; folded under it, what the next one asks and gives, and the ladder. */
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { picturesOf } from "../../../../../../libs/web/gameUi/build/askPictures.ts";
import { picture } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { bar, button, cols, fold, grow, note, row, say, title, well } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { rankView } from "./model.ts";

export function rankLine(s: GameState, rules: Rules, open: boolean, flip: () => void, build: (id: string) => void): HTMLElement[] {
  const r = rankView(s, rules), ask = r.asks.find((a) => a.have < a.need) ?? r.asks[0];
  const head = r.rank ? `${r.name} · ${r.rank}${r.rank === 1 ? "er" : "e"} rang` : r.name;
  const under = r.next && ask ? `${r.next.name} : ${ask.ask.text} ${ask.have} / ${ask.need} · tu gagnes : ${r.next.gives}` : r.gives;
  const line = fold(open, head, flip, grow(h("b", {}, head), h("small", { class: "rank-under", title: under }, under)));
  if (!open) return [line];
  return [
    line,
    ...(r.next?.waitAge ? [note(r.next.waitAge, "gold")] : []),
    ...r.asks.map((a) => say([h("b", {}, a.ask.text), bar(a.need ? a.have / a.need : 1, a.ask.text)], "", {
      picture: row(...picturesOf(rules, a.ask).map((url) => picture(url))),
      actions: [h("b", { class: a.have >= a.need ? "ok" : "" }, a.have >= a.need ? "fait" : `${a.have} / ${a.need}`)],
    })),
    ...(r.hint ? [note(r.hint)] : []),
    ...(r.hut ? [button({ text: "Poser une hutte", kind: "go", data: { k: "hut" }, press: () => build(r.hut!) })] : []),
    ...(r.next ? [title("Tu gagneras"), well(h("div", {}, `${r.next.gives}.`), ...r.next.gains.map((g) => h("div", { class: "dim" }, `+ ${g}`)))] : []),
    ...(r.gives ? [title("Ton rang donne"), well(`${r.gives}.`)] : []),
    cols(r.ladder.length, ...r.ladder.map((l, i) => h("div", { class: `ui-well town-rank${i + 1 === r.rank ? " here" : ""}` },
      h("b", { class: l.done ? "ok" : "dim" }, l.name), h("small", {}, i + 1 === r.rank ? "toi" : `âge ${l.age}`)))),
  ];
}
