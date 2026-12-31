/// <reference lib="dom" />
/** What stands on the tree: the card of an age with its panels, the tile of a research, of a quarter, of a piece. */
import { unlockOf } from "@iso-engine/game/rules/lookup.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { h } from "../../dom.ts";
import { itemPicture } from "../kit/goods.ts";
import { icon, type IconName, picture } from "../kit/icons.ts";
import { groupOf } from "./groups.ts";
import { givesName, givesOf, givesOfKind, kindOf, kindOfPiece, markName } from "./kinds.ts";
import { givesSign, sign } from "./parts.ts";
import { type PanelId, PANEL_NAME } from "./panels.ts";
import { homeOf, type Piece, pieceOf, researchPiece } from "./pieces.ts";
import { buildUrl, piecePicture, quarterPictures, unlockPicture } from "./pictures.ts";
import { KIND_NAME, statusOf } from "./status.ts";
import { type Box, type Cards, quarterBuild } from "./treeLayout.ts";
import { bareButton } from "../kit/pieces.ts";
import { looking } from "../pictures/growPictures.ts";

/** The name on a tile: without its article. */
export const shortName = (name: string): string => name.replace(/^(Le |La |Les |Une |Un |L'|L’)/, "").replace(/^./, (c) => c.toUpperCase());

export const at = (p: Box, from?: Box): Record<string, string> => ({ left: `${p.x - (from?.x ?? 0)}px`, top: `${p.y - (from?.y ?? 0)}px`, width: `${p.w}px`, height: `${p.h}px` });

const ICONS: Record<Exclude<PanelId, "harvest">, IconName> = { school: "know", food: "food", work: "build", store: "depot", home: "home", town: "town" };

export function cards(rules: Rules, s: GameState, tree: Cards, press: () => void): HTMLElement[] {
  return tree.bands.map((b) =>
    h("div", { class: `band ${b.age === s.age ? "now" : ""}`, dataset: { card: String(b.age) }, style: at(b), onclick: press },
      ...b.panels.map((p) =>
        h("div", { class: `kp${p.empty ? " none" : ""}`, dataset: { panel: p.id }, style: at(p, b) },
          h("div", { class: "ui-row" }, p.id === "harvest" ? itemPicture("grain") : icon(ICONS[p.id]), h("b", {}, PANEL_NAME[p.id]), p.empty ? h("small", {}, "rien à cet âge") : null)))));
}

export interface TileOn {
  press(id: string): void;
  /** The pointer is over it ("": none). */
  over(id: string, mouse: boolean): void;
}

function tile(id: string, cls: string, label: string, p: Box, on: TileOn, ...inside: (HTMLElement | null)[]): HTMLElement {
  return bareButton({
    class: `nd ${cls}`, title: label, attrs: { "aria-label": label }, dataset: { id }, style: at(p),
    onclick: (e: Event) => (e?.stopPropagation(), on.press(id)),
    onpointerenter: (e: PointerEvent) => on.over(id, e.pointerType === "mouse"),
    onpointerleave: () => on.over("", true),
  }, ...inside);
}

const name = (text: string) => h("b", { lang: "fr" }, text);

export interface Art {
  el: HTMLElement;
  /** Some of it is still being made. */
  coming: boolean;
}

/** The picture of a tile: a quarter shows its first pieces, else its picture. Empty rather than another's while it is made. */
export function nodeArt(rules: Rules, id: string, p: Box): Art {
  const piece = pieceOf(rules, id), u = piece ? undefined : unlockOf(rules, id)!, home = u && p.quarter ? quarterBuild(rules, u) : undefined;
  const many = home ? looking(() => quarterPictures(home)) : undefined;
  if (many && (many.coming || many.value.length)) return { el: h("span", { class: "group-art" }, ...many.value.map((url) => picture(url))), coming: many.coming };
  const one = looking(() => piece ? piecePicture(rules, piece) : home ? buildUrl(home) : unlockPicture(rules, u!));
  return { el: one.coming ? h("i", { class: "ui-pic coming" }) : picture(one.value), coming: one.coming };
}

/** A piece of a quarter with no research: as its quarter is, known or not; no price. */
function pieceTile(s: GameState, rules: Rules, piece: Piece, p: Box, on: TileOn, art: HTMLElement): HTMLElement {
  const open = s.unlocks.includes(piece.quarter.id);
  const gives = givesOfKind(rules, piece.kind), brings = kindOfPiece(piece.build, piece.kind);
  const label = `${piece.kind.name}${brings ? ` · ${markName(brings)}` : ""}${gives ? ` · ${givesName(gives)}` : ""} · ${open ? piece.build.name : `s’ouvre avec ${piece.build.name}`}`;
  return tile(piece.id, `st-${open ? "known" : "blocked"}`, label, p, on,
    art, name(piece.kind.name), brings ? sign(brings, true) : null, gives ? givesSign(gives) : null);
}

/** A research: a tile (picture over name) or, a composed building, one as wide as its panel; its marks in the corners. */
export function nodeTile(s: GameState, rules: Rules, id: string, p: Box, on: TileOn, art: HTMLElement): HTMLElement {
  const piece = pieceOf(rules, id);
  if (piece) return pieceTile(s, rules, piece, p, on, art);
  const u = unlockOf(rules, id)!, st = statusOf(s, rules, u);
  const run = st.kind === "running" ? h("span", { class: "fill" }, h("i", { dataset: { live: "1" }, style: { width: `${Math.round(st.progress * 100)}%` } })) : null;
  const brings = kindOf(rules, u), gives = givesOf(rules, u), group = groupOf(rules, id), home = p.quarter ? quarterBuild(rules, u) : undefined;
  const grown = homeOf(rules, id), made = researchPiece(rules, id)?.kind.name, of = grown?.build ?? (group && group.id !== id ? group.build : undefined);
  const label = `${home ? `${home.name} · ` : ""}${made && made !== shortName(u.name) ? `${made} · Recherche : ` : ""}${u.name}${brings ? ` · ${markName(brings)}` : ""}${gives ? ` · ${givesName(gives)}` : ""}${of ? ` · ${of.name}` : ""} · ${KIND_NAME[st.kind]}`;
  return tile(id, `st-${st.kind}${p.quarter ? " quarter" : ""}`, label, p, on,
    art,
    name(home?.name ?? made ?? shortName(u.name)),
    brings ? sign(brings, !!group || !!grown || !!quarterBuild(rules, u)) : null, gives ? givesSign(gives) : null,
    // the colour says the state; only the place in the line needs a number
    st.kind === "line" ? h("em", {}, String(st.line)) : null, run);
}
