/// <reference lib="dom" />
/** « La Fonderie », the menu of pieces: the shapes of the track, the tricks and the machines; their names, drawings and words. */
import { wrapOf } from "./deal.ts";
import type { Pick } from "./drive.ts";
import { type Make, type Plant, type Want } from "./types.ts";

export type Special = Exclude<Make, "belt">;
const LINES: Record<string, string> = {
  wideLeft: "M20 21V19C20 10 14 5 4 5", left: "M16 21V13Q16 8 11 8H5", ahead: "M12 21V3",
  right: "M8 21V13Q8 8 13 8H19", wideRight: "M4 21V19C4 10 10 5 20 5",
};
/** The ways a piece of track goes, and their names. */
export const WAYS = ["wideLeft", "left", "ahead", "right", "wideRight"] as const;
export const WAY_NAMES: Record<typeof WAYS[number], string> = { wideLeft: "Long virage à gauche", left: "À gauche", ahead: "Tout droit", right: "À droite", wideRight: "Long virage à droite" };
export const TRICKY: readonly Special[] = ["slide", "dive", "hill", "launch", "twist", "loop", "bigloop", "jump", "brake"];
const SAYS: Record<Special, string> = {
  slide: "Toboggan : descend de 2 sur 1 case",
  drop: "Grande chute : tombe de 4 en 2 cases",
  dive: "Chute libre : tombe de 8 en 3 cases",
  hill: "Bosse de 3 cases : prise vite, le colis décolle",
  twist: "Vrille : un tour sur soi en 4 cases",
  lift: "Montée raide : monte de 4 en 2 cases",
  elevator: "Élévateur : Construire encore pour l’empiler. Lentement : un Frein avant",
  brake: "Frein : ralentit avant un virage serré",
  launch: "Lanceur : pousse fort ; deux pour un petit looping, trois pour un grand",
  jump: "Trampoline : saute par-dessus 3 cases",
  loop: "Petit looping : tombe de 8 juste avant",
  bigloop: "Grand looping : tombe de 12 juste avant",
  wash: "Laveuse : amène l’eau contre son côté, elle enlève la boue",
  join: "Assembleuse : amène la 2e chose contre son côté",
  unwrap: "Déballeuse : l’emballage vide sort par le côté",
  pack: "Emballeuse : amène l’emballage contre son côté",
  paint: "Peinture : amène le pot contre son côté",
  stamp: "Tampon : amène l’encre contre son côté",
  ribbon: "Ruban : amène le ruban contre son côté",
};
/** 1: there from the start (what makes a coaster, and the wash). Else it comes with the first order that asks for it. */
const KNOWN: Record<Special, number> = { slide: 1, drop: 1, dive: 1, hill: 1, launch: 1, twist: 1, loop: 1, bigloop: 1, jump: 1, lift: 1, elevator: 1, brake: 1, wash: 1, join: 2, unwrap: 3, pack: 3, paint: 4, stamp: 5, ribbon: 6 };
export const SPECIALS = Object.keys(KNOWN) as Special[];
/** The order of this arena that brings it; 0: it is there. */
export function unlockedBy(p: Plant, make: Special): number {
  const by = p.locks?.[make];
  if (by !== undefined) return p.orders.some((o) => o.n === by && o.state === "shut") ? by : 0;
  if (KNOWN[make] === 1) return 0;
  const first = p.orders.find((o) => o.ports.some((k) => { const w = p.ports[k].wants; return !!w && w !== "any" && neededFor(w, wrapOf(w.item)).includes(make); }));
  return !first || first.state !== "shut" ? 0 : first.n;
}
export const saysOf = (pick: Pick): string => SAYS[pick as Special] ?? "";
/** Two rails and their sleepers along a line; of a way seen from above, of a slope seen from its side. */
export function lineGlyph(what: typeof WAYS[number] | -1 | 0 | 1 | "lift" | "drop" | "elevator", size: number): HTMLElement {
  const el = document.createElement("span"), d = what === "elevator" ? "M12 23V2M6 8l6-6 6 6" : what === "lift" ? "M8 23L15 1" : what === "drop" ? "M8 1L15 23" : typeof what === "string" ? LINES[what] : what > 0 ? "M3 20L21 4" : what < 0 ? "M3 4L21 20" : "M2 12H22";
  el.className = "fglyph";
  el.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" aria-hidden="true"><path d="${d}" stroke="currentColor" stroke-width="7"/><path d="${d}" stroke="#2a2038" stroke-width="3.600"/><path d="${d}" stroke="currentColor" stroke-width="3.600" stroke-dasharray="1.600 2.400"/></svg>`;
  return el;
}
/** The pieces a door asks for, from the way the thing leaves its building. */
export function neededFor(want: Want, wrap: string | undefined): Special[] {
  const list: Special[] = [];
  if (want.clean) list.push("wash");
  if (want.with) list.push("join");
  if (want.wrap !== undefined && want.wrap !== wrap) {
    if (wrap) list.push("unwrap");
    if (want.wrap) list.push("pack");
  }
  // (one station lays one colour: a mix takes two, one after the other)
  for (let bit = 1; bit <= (want.paint ?? 0); bit <<= 1) if (want.paint! & bit) list.push("paint");
  if (want.stamp) list.push("stamp");
  if (want.ribbon) list.push("ribbon");
  return list;
}
