/// <reference lib="dom" />
/**
 * The tab of improvement of a composed building: its size, then what it may get (only when it has something), what may
 * be added, and what may be taken down, all as cards. Taking down is one click; the order leaves a moment later.
 */
import { counted } from "../../../../../../libs/engine/game/growFree.ts";
import { growRemovable, cutLoss } from "@iso-engine/game/growRemove.ts";
import { settledOf } from "@iso-engine/game/growing.ts";
import { followsGround } from "@iso-engine/game/quarterHeights.ts";
import { isCourtTarget } from "@iso-engine/game/growTypes.ts";
import type { GrowKind } from "@iso-engine/game/growTypes.ts";
import { placesOf } from "@iso-engine/game/conf.ts";
import { sizeOf } from "@iso-engine/game/levels.ts";
import { say } from "@iso-engine/game/rules.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { buildPicture } from "../../../../../../libs/web/gameUi/buildPictures.ts";
import { icon, type IconName, picture } from "../icons.ts";
import type { GrowChoice } from "../../play/growChoice.ts";
import type { GrowFlag } from "../../../../../../iso-game/page/growFlag.ts";
import { card, cards, prices } from "./cards.ts";
import type { Delayed } from "./delayed.ts";
import { gainLines, kindGains, type Line, lossLines } from "../../../../../../libs/web/gameUi/build/gains.ts";
import { CHECKING, closedWhy, type GrowView, kindAge } from "./growView.ts";
import { demolishCard, improvements, levelNotes } from "./improve.ts";
import { note } from "./squares.ts";
import { quarterBuild, quarterTop } from "./quarterTab.ts";
import { choices } from "./three.ts";

/** The picture of a kind of piece: the building whose work it does, else what it gives. */
function art(v: GrowView, k: GrowKind): HTMLElement {
  const work = v.rules.builds.find((b) => b.id === k.gives?.work?.build);
  if (work) return picture(buildPicture(work, v.s.age));
  const g = k.gives ?? {};
  const name: IconName = g.beds ? "town" : g.capacity ? "bag" : g.hands ? "people" : isCourtTarget(k.target) ? "terrain" : "build";
  return icon(name);
}

/** One segment for each unit it could ever have: done, ordered, free, and dim for what its level still blocks. */
function size(v: GrowView): HTMLElement {
  const done = counted(v.g, v.p.grow!.done), ordered = counted(v.g, v.units), cap = sizeOf(v.def, v.p);
  return h("div", { class: "i2-grow-gauge" }, h("div", { class: "i2-line" }, h("span", {}, "Taille"), h("small", {}, `${done}${ordered ? ` + ${ordered}` : ""} / ${cap} morceaux`)),
    h("div", { class: "i2-grow-size" }, ...Array.from({ length: v.g.max }, (_, i) => h("i", { class: i < done ? "done" : i < done + ordered ? "ordered" : i >= cap ? "locked" : "" }))));
}

/** Which of these ages are shown, and the buttons that choose one (none when all are the same). */
function byAge(v: GrowView, list: number[]): { shown: (age: number) => boolean; bar: HTMLElement[] } {
  const ages = [...new Set(list)].sort((a, b) => a - b), { ui } = v;
  const on = ages.length > 1 && ages.includes(ui.kindAge!) ? ui.kindAge : null;
  const button = (age: number | null, text: string, title: string) =>
    h("button", { type: "button", class: on === age ? "on" : "", title, dataset: { age: String(age ?? "") }, attrs: { "aria-pressed": String(on === age), "aria-label": title }, onclick: () => (ui.kindAge = age, v.redraw()) }, text);
  return {
    shown: (age) => on === null || age === on,
    bar: ages.length > 1 ? [h("div", { class: "i2-ages", attrs: { role: "group", "aria-label": "Âge" } }, h("span", {}, "Âge"), button(null, "Tout", "Tous les âges"), ...ages.map((a) => button(a, String(a), `Âge ${a}`)))] : [],
  };
}

const standing = (v: GrowView, kind: string) => settledOf(v.p).filter((k) => k === kind).length;

function build(v: GrowView): HTMLElement[] {
  const all = v.g.kinds.filter((k) => !v.final.has(k.id)), age = (k: GrowKind) => kindAge(v.rules, v.def, k);
  const { shown: inAge, bar } = byAge(v, all.map(age)), kinds = all.filter((k) => inAge(age(k)));
  const at = (id: string) => v.room.kinds.find((x) => x.id === id)!;
  const open = kinds.filter((k) => !at(k.id).locked), shut = kinds.filter((k) => at(k.id).locked);
  if (!kinds.length) return [note("Agrandi au maximum")];
  // as many pieces as its level allows: the cards lead to the level
  const full = v.p.built && v.room.max < v.g.max && v.room.total >= v.room.max;
  return [
    ...bar,
    ...(open.length ? [h("h3", {}, "Disponibles"), cards(open.map((k) => {
      const { can } = at(k.id), no = can ? v.blocked.get(k.id) : undefined, checking = can && !no && !!v.fits && !v.fits.has(k.id);
      const why = no ?? (checking && !v.starting ? CHECKING : can ? "" : closedWhy(v.rules, v.g, v.room, k.id) || "Plus de place");
      const shown = { name: k.name, picture: art(v, k), age: age(k), lines: gainLines(kindGains(v, v.def, k, standing(v, k.id))), cost: prices(v.rules, k.cost, v.s, k.cost.length ? "Coût :" : "") };
      if (full && !k.way) return card({ ...shown, reason: "Améliore le bâtiment pour continuer", title: "Voir l'amélioration", data: { improve: "1", kind: k.id }, press: () => (v.ui.mode = "level", v.redraw()) });
      return card({
        ...shown, reason: why,
        cls: no ? "blocked" : "", title: no ?? k.text ?? k.name, disabled: !can || v.starting || !!no || checking, data: { do: `add:${k.id}`, kind: k.id },
      });
    }))] : []),
    ...(shut.length ? [h("h3", {}, "À rechercher"), cards(shut.map((k) => {
      const why = closedWhy(v.rules, v.g, v.room, k.id);
      return card({ name: k.name, picture: art(v, k), age: age(k), lines: gainLines(kindGains(v, v.def, k, standing(v, k.id))), locked: true, reason: why, cls: "unsearched", title: `${why} : voir la recherche`, data: { study: k.unlock!, kind: k.id } });
    }))] : []),
  ];
}

/** One card for each kind that stands, with how many; then the whole building. */
function down(v: GrowView, choice: GrowChoice | null, wait: Delayed): HTMLElement[] {
  const mine = choice?.id === v.p.id ? choice : null;
  const view = mine?.view(), all = settledOf(v.p);
  const kindOf = (id: string) => v.g.kinds.find((x) => x.id === id)!;
  const every = growRemovable(v.rules, v.p, v.s), age = (k: GrowKind) => kindAge(v.rules, v.def, k);
  const { shown, bar } = byAge(v, every.map((x) => age(kindOf(x.kind)))), kinds = every.filter((x) => shown(age(kindOf(x.kind))));
  // the generator says beforehand whether the building closes without it
  mine?.test(kinds.flatMap(({ kind }) => {
    const units = view?.units ?? [], next = all.findLastIndex((x, i) => x === kind && !units.includes(i));
    return next < 0 || cutLoss(v.s, v.rules, v.p, [...units, next]).why ? [] : [[...units, next]];
  }));
  return [
    note("Un clic sur une carte, ou sur une partie du bâtiment, la démolit."),
    ...bar,
    cards(kinds.map(({ kind, n, why }) => {
      const k = kindOf(kind);
      const chosen = view?.loss?.kinds.find((x) => x.kind === kind)?.n ?? 0, units = view?.units ?? [];
      // one more of this kind, with what is chosen already
      const next = all.findLastIndex((x, i) => x === kind && !units.includes(i));
      const loss = next < 0 ? null : cutLoss(v.s, v.rules, v.p, [...units, next]);
      const no = loss ? loss.why ?? (units.length ? null : why) : null;
      const takes = next < 0 || no || !mine ? undefined : mine.takes([...units, next]);
      const shape = takes === false ? say(v.rules, "grow_cut_shape") : "", checking = !!mine && next >= 0 && !no && takes === undefined;
      const one = next < 0 || no ? [] : cutLoss(v.s, v.rules, v.p, [next]).back;
      // one unit: what it gave when it came, over those that stay
      const left = next < 0 ? 0 : n - chosen - 1, closes = left === 0 && kindGains(v, v.def, k, 0).some((g) => ["places", "porters", "research"].includes(g.key));
      const gone = lossLines(kindGains(v, v.def, k, Math.max(0, left)));
      const alone = next < 0 ? null : cutLoss(v.s, v.rules, v.p, [next]);
      const part = v.parts.find((q) => q.part!.kind === kind);
      const at = part ? v.s.citizens.filter((z) => z.job === part.id).length : 0;
      const freed = part && !closes && part.part!.porters === undefined && at > placesOf(v.rules.builds.find((b) => b.id === part.build)!, part) - 1;
      const moved = alone?.goods.reduce((a, x) => a + x.n, 0) ?? 0;
      const more: Line[] = [
        ...(closes ? [{ text: at ? `Le métier ferme : ${at} libéré${at > 1 ? "s" : ""}` : "Le métier ferme", down: true }] : []),
        ...(freed ? [{ text: "− 1 habitant au travail (libéré)", down: true }] : []),
        ...(alone?.moving ? [{ text: `${alone.moving} habitant${alone.moving > 1 ? "s" : ""} à reloger`, down: true }] : []),
        ...(moved ? [{ text: `${moved} pièces à ranger ailleurs`, down: true }] : []),
      ];
      return card({
        name: k.name, picture: art(v, k), age: age(k), count: n, lines: [...gone.slice(0, 1), ...more, ...gone.slice(1)], note: chosen ? `${chosen} à démolir` : "",
        cost: no || next < 0 ? null : prices(v.rules, one, undefined, one.length ? "Rendu :" : "Rien à rendre") ?? h("span", { class: "i2-prices" }, "Rien à rendre"),
        reason: no ? say(v.rules, no.code, no.vars) : shape || (checking ? CHECKING : ""), cls: `down${chosen ? " going" : ""}${shape ? " blocked" : ""}`,
        title: no ? say(v.rules, no.code, no.vars) : shape || `Démolir : ${k.name}`, disabled: !!no || !!shape || checking || next < 0 || !mine, data: { do: `minus:${kind}`, kind },
      });
    })),
    ...(v.def.removable ? [] : [cards(demolishCard(v, wait, "Tout le bâtiment"))]),
  ];
}

/** The flag of the quarter: to plant, to move or to take away. Only those that lay out their own streets heed it. */
function flagLine(v: GrowView, flag: GrowFlag | null): HTMLElement[] {
  if (!flag || v.starting || !followsGround(v.g.config) || counted(v.g, v.p.grow!.done) >= v.g.max) return [];
  const button = (what: string, text: string, title: string) => h("button", { type: "button", class: "i2-go", title, dataset: { do: `flag:${what}` } }, text);
  if (flag.waiting === v.p.id) return [h("div", { class: "i2-line i2-wait i2-flag", attrs: { role: "status" } }, h("b", {}, "Touche la carte : le quartier grandira plutôt de ce côté."), button("keep", "Annuler", "Ne rien changer"))];
  const up = v.p.grow!.flag;
  return [h("div", { class: "i2-line i2-wait" }, h("span", {}, up ? "Il grandit plutôt vers son drapeau." : "Il grandit où le terrain est le meilleur."),
    button("put", up ? "Déplacer le drapeau" : "Planter un drapeau", "Choisir sur la carte de quel côté il grandit"), ...(up ? [button("off", "Retirer", "Retirer le drapeau")] : []))];
}

export function growImprove(v: GrowView, choice: GrowChoice | null, wait: Delayed, flag: GrowFlag | null = null): HTMLElement[] {
  const { p, ui } = v;
  const better = [...improvements(v, p, "", v.def.age), ...v.parts.flatMap((q) => {
    const k = v.g.kinds.find((x) => x.id === q.part!.kind);
    return improvements(v, q, k?.name ?? "", k ? kindAge(v.rules, v.def, k) : v.def.age);
  })];
  const more = levelNotes(v);
  if (ui.mode === "level" && !better.length) ui.mode = "build";
  const mode = (m: typeof ui.mode, label: string) => ({ label, on: ui.mode === m, data: { mode: m }, press: () => (ui.mode = m, v.redraw()) });
  const level = () => {
    const { shown, bar } = byAge(v, better.map((x) => x.age!));
    return [...bar, cards(better.filter((x) => shown(x.age!)).map((x) => x.card)), ...more];
  };
  const quarter = !!v.room.quarter;
  return [
    ...(quarter ? quarterTop(v) : [size(v)]),
    choices("Amélioration", [...(better.length ? [mode("level", "Améliorer")] : []), mode("build", "Construire"), mode("down", "Démolir")], "modes"),
    ...(ui.mode === "level" ? level() : ui.mode === "down" ? down(v, choice, wait) : [...flagLine(v, flag), ...(quarter ? quarterBuild(v) : build(v))]),
  ];
}
