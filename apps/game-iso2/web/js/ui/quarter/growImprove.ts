/// <reference lib="dom" />
/**
 * The tab of improvement of a composed building: its size, then what it may get (only when it has something), what may
 * be added, and what may be taken down, all as cards. Taking down is one click; the order leaves a moment later.
 */
import { counted } from "../../../../../../libs/engine/game/growing/free.ts";
import { growRemovable, cutLoss } from "@iso-engine/game/growing/remove.ts";
import { settledOf } from "@iso-engine/game/growing/pay.ts";
import { followsGround } from "@iso-engine/game/quarters/heights.ts";
import { isCourtTarget } from "@iso-engine/game/growing/types.ts";
import type { GrowKind } from "@iso-engine/game/growing/types.ts";
import { placesOf } from "@iso-engine/game/conf.ts";
import { bonusGone } from "@iso-engine/game/quarters/bonus.ts";
import { sizeOf } from "@iso-engine/game/sites/levels.ts";
import { say } from "@iso-engine/game/rules.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { buildPicture } from "../../../../../../libs/web/gameUi/pictures/buildPictures.ts";
import { icon, type IconName, picture } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import type { GrowChoice } from "../../play/growing/growChoice.ts";
import type { GrowFlag } from "../../../../../../iso-game/page/growFlag.ts";
import { price } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { apart, bar as gauge, button, choices, note, row } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { tile, tiles } from "../../../../../../libs/web/gameUi/kit/tile.ts";
import type { Delayed } from "../parts/delayed.ts";
import { gainLines, kindGains, type Line, lossLines } from "../../../../../../libs/web/gameUi/build/gains.ts";
import { CHECKING, closedWhy, type GrowView, kindAge } from "./growView.ts";
import { demolishCard, improvements, levelNotes } from "../building/improve.ts";
import { buildGroups, waitPicture } from "./buildGroups.ts";
import { bonusLines, quarterBuild, quarterTop } from "./quarterTab.ts";
import { emptyHome } from "./homeTab.ts";

/** The picture of a kind of piece: the building whose work it does, else what it gives. */
function art(v: GrowView, k: GrowKind): HTMLElement {
  const work = v.rules.builds.find((b) => b.id === k.gives?.work?.build);
  if (work) return picture(buildPicture(work, v.s.age));
  const g = k.gives ?? {};
  const name: IconName | null = g.beds ? "town" : g.capacity ? "bag" : g.hands ? "people" : isCourtTarget(k.target) ? "terrain" : null;
  return name ? icon(name) : waitPicture();
}

/** How many units it has, of those its level allows. */
function size(v: GrowView): HTMLElement[] {
  const done = counted(v.g, v.p.grow!.done), ordered = counted(v.g, v.units), cap = sizeOf(v.def, v.p);
  return [apart(h("span", {}, "Taille"), h("small", {}, `${done}${ordered ? ` + ${ordered}` : ""} / ${cap} bâtiments`)), gauge((done + ordered) / cap)];
}

/** Which of these ages are shown, and the buttons that choose one (none when all are the same). */
function byAge(v: GrowView, list: number[]): { shown: (age: number) => boolean; bar: HTMLElement[] } {
  const ages = [...new Set(list)].sort((a, b) => a - b), { ui } = v;
  const on = ages.length > 1 && ages.includes(ui.kindAge!) ? ui.kindAge : null;
  const all = [{ id: "", label: "Tout", title: "Tous les âges" }, ...ages.map((a) => ({ id: String(a), label: String(a), title: `Âge ${a}` }))];
  return {
    shown: (age) => on === null || age === on,
    bar: ages.length > 1 ? [row(h("small", {}, "Âge"), choices(all, String(on ?? ""), (id) => (ui.kindAge = id ? Number(id) : null, v.redraw()), "age"))] : [],
  };
}

const standing = (v: GrowView, kind: string) => settledOf(v.p).filter((k) => k === kind).length;

function build(v: GrowView): HTMLElement[] {
  const all = v.g.kinds.filter((k) => !k.free && !v.final.has(k.id)), age = (k: GrowKind) => kindAge(v.rules, v.def, k);
  const { shown: inAge, bar } = byAge(v, all.map(age)), kinds = all.filter((k) => inAge(age(k)));
  const at = (id: string) => v.room.kinds.find((x) => x.id === id)!;
  if (!kinds.length) return [note("Agrandi au maximum")];
  // as many buildings as its level allows: the cards lead to the level
  const full = v.p.built && v.room.max < v.g.max && v.room.total >= v.room.max;
  return [...bar, ...buildGroups(v, kinds.map((k) => {
    // the click of a card to research is read by the window (`data-study`)
    if (at(k.id).locked) {
      const shut = closedWhy(v.rules, v.g, v.room, k.id);
      return { why: shut, card: tile({ name: k.name, picture: art(v, k), shut, data: { study: k.unlock!, kind: k.id }, press: () => {} }) };
    }
    const { can } = at(k.id), no = can ? v.blocked.get(k.id) : undefined, checking = can && !no && !!v.fits && !v.fits.has(k.id);
    const why = no ?? (checking && !v.starting ? CHECKING : can ? "" : closedWhy(v.rules, v.g, v.room, k.id) || "Plus de place");
    const shown = { name: k.name, picture: art(v, k), corner: `Âge ${age(k)}`, gains: gainLines(kindGains(v, v.def, k, standing(v, k.id))), cost: price(v.rules, k.cost, { s: v.s }) };
    if (full && !k.way && !k.free) {
      const better = "Améliore le bâtiment pour continuer";
      return { why: better, card: tile({ ...shown, why: better, title: "Voir l'amélioration", data: { improve: "1", kind: k.id }, press: () => (v.ui.mode = "level", v.redraw()) }) };
    }
    return {
      why: why === CHECKING ? "" : why,
      card: tile({ ...shown, why, cls: no ? "blocked" : "", title: no ?? k.text ?? k.name, disabled: !can || v.starting || !!no || checking, data: { do: `add:${k.id}`, kind: k.id } }),
    };
  }))];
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
    note("Un clic sur une carte, ou sur une partie du bâtiment, la démolit. 3 s pour annuler."),
    ...bar,
    tiles(kinds.map(({ kind, n, why }) => {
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
      // what the bonuses of the block give is lost only with the last block of its kind (they count once)
      const bonus = bonusLines(k, true), rest = lossLines(kindGains(v, v.def, k, Math.max(0, left)));
      const taken = next < 0 ? units : [...units, next], lost = !!bonus.length && bonusGone(v.s, v.rules, v.p, all.filter((_, i) => !taken.includes(i)), kind);
      const kept = lost ? bonus : bonusLines({ ...k, bonus: undefined }, true);
      const gone = bonus.length ? [...kept, ...rest.filter((l) => !l.text.endsWith("Décor"))] : rest;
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
      const said = no ? say(v.rules, no.code, no.vars) : "";
      return tile({
        name: k.name, picture: art(v, k), corner: `Âge ${age(k)}`, mark: `×${n}`, gains: [...gone.slice(0, 1), ...more, ...gone.slice(1)], note: chosen ? `${chosen} à démolir` : "",
        cost: no || next < 0 ? null : one.length ? price(v.rules, one, { text: "Rendu :" }) : h("small", {}, "Rien à rendre"),
        why: said || shape || (checking ? CHECKING : ""), cls: shape ? "blocked" : "", on: chosen ? true : undefined,
        title: said || shape || `Démolir : ${k.name}`, disabled: !!no || !!shape || checking || next < 0 || !mine, data: { do: `minus:${kind}`, kind },
      });
    })),
    ...(v.def.removable ? [] : [tiles(demolishCard(v, wait, "Tout le bâtiment"))]),
    ...(v.def.houses ? emptyHome(v) : []),
  ];
}

/** The flag of the quarter: to plant, to move or to take away. Only those that lay out their own streets heed it. */
function flagLine(v: GrowView, flag: GrowFlag | null): HTMLElement[] {
  if (!flag || v.starting || !followsGround(v.g.config) || counted(v.g, v.p.grow!.done) >= v.g.max) return [];
  const small = (what: string, text: string, title: string) => button({ text, mini: true, title, data: { do: `flag:${what}` } });
  if (flag.waiting === v.p.id) {
    const line = apart(h("b", { class: "gold" }, "Touche la carte : le quartier grandira plutôt de ce côté."), small("keep", "Annuler", "Ne rien changer"));
    line.setAttribute("role", "status");
    line.classList.add("bw-flag");
    return [line];
  }
  const up = v.p.grow!.flag;
  return [apart(h("small", {}, up ? "Il grandit plutôt vers son drapeau." : "Il grandit où le terrain est le meilleur."),
    row(small("put", up ? "Déplacer le drapeau" : "Planter un drapeau", "Choisir sur la carte de quel côté il grandit"), up ? small("off", "Retirer", "Retirer le drapeau") : null))];
}

export function growImprove(v: GrowView, choice: GrowChoice | null, wait: Delayed, flag: GrowFlag | null = null): HTMLElement[] {
  const { p, ui } = v;
  const better = [...improvements(v, p, "", v.def.age), ...v.parts.flatMap((q) => {
    const k = v.g.kinds.find((x) => x.id === q.part!.kind);
    return improvements(v, q, k?.name ?? "", k ? kindAge(v.rules, v.def, k) : v.def.age);
  })];
  const more = levelNotes(v);
  if (ui.mode === "level" && !better.length) ui.mode = "build";
  const modes: { id: typeof ui.mode; label: string }[] = [...(better.length ? [{ id: "level" as const, label: "Améliorer" }] : []), { id: "build", label: "Construire" }, { id: "down", label: "Démolir" }];
  const level = () => {
    const { shown, bar } = byAge(v, better.map((x) => x.age!));
    return [...bar, tiles(better.filter((x) => shown(x.age!)).map((x) => x.card)), ...more];
  };
  const quarter = !!v.room.quarter;
  return [
    ...(quarter ? quarterTop(v) : size(v)),
    choices(modes, ui.mode, (m) => (ui.mode = m, v.redraw()), "mode"),
    ...(ui.mode === "level" ? level() : ui.mode === "down" ? down(v, choice, wait) : [...flagLine(v, flag), ...(quarter ? quarterBuild(v) : build(v))]),
  ];
}
