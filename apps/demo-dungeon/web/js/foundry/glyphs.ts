/// <reference lib="dom" />
/**
 * The small drawings of « La Fonderie » for the marks and the buttons: wraps, supplies, makes, a parcel, a want. Inline SVG,
 * sized by its own attributes, in a span.fglyph.
 */
import { MAKE_NAMES, type Make, PAINT_HEX, type Paint, type Parcel, type Supply, SUPPLY_NAMES, type Want, type Wrap } from "./types.ts";

const WRAP_HEX: Record<Wrap, string> = { crate: "#c79a62", barrel: "#b0703f", sack: "#d9c79a" };
const LINE = 'stroke="#2a2038" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"';
const svg = (body: string, size: number, title: string) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" role="img" aria-label="${title.replace(/[&<>"]/g, "")}">${body}</svg>`;
function glyph(html: string): HTMLElement {
  const el = document.createElement("span");
  el.className = "fglyph";
  el.style.display = "inline-flex", el.style.alignItems = "center", el.style.gap = "1px";
  el.innerHTML = html;
  return el;
}
const path = (d: string, fill: string) => `<path d="${d}" fill="${fill}" ${LINE}/>`;
function wrapBody(wrap: Wrap, fill: string): string {
  if (wrap === "crate") return path("M4 7h16v14H4z", fill) + path("M4 7l3-3h10l3 3z", fill) + `<path d="M4 11h16M4 17h16" ${LINE}/>`;
  if (wrap === "barrel") return path("M7 4h10c3 4 3 13 0 17H7C4 17 4 8 7 4z", fill) + `<path d="M5 8.5h14M5 16.5h14" ${LINE}/>`;
  return path("M9 8C5 10 3 16 5 20c3 2 11 2 14 0 2-4 0-10-4-12l2-4H7z", fill) + `<path d="M9 8h6" ${LINE}/>`;
}
const MUD_HEX = "#7d7440";
const DROP_BODY = path("M12 3c4 6 6 8.500 6 12a6 6 0 0 1-12 0c0-3.500 2-6 6-12z", "#6fc3ff");
/** Drips and lumps of mud over a parcel. */
const MUD = path("M3 7c3-2 5 1 8 0s6-2 9 0c1 2-1 3-2 3s0 4-2 4-1-3-3-3-1 2-3 2-1-3-2-3-1 5-3 5 0-5-1-5-2-1-1-3z", "#5a4a24") +
  `<circle cx="7" cy="20" r="1.800" fill="#5a4a24"/><circle cx="17" cy="19" r="2.200" fill="#5a4a24"/>`;
const STAR = path("M12 3l2.6 5.6 6 .7-4.5 4.100 1.200 6L12 16.400 6.700 19.400l1.200-6L3.400 9.300l6-.7z", "#ffe14a");
const BOW = path("M12 12L4 7v10zM12 12l8-5v10z", "#ff5fa2") + `<circle cx="12" cy="12" r="2.6" fill="#ff5fa2" ${LINE}/>`;
const BARE = `<path d="M4 7h16v13H4z" fill="none" stroke="#fff" stroke-width="1.6" stroke-dasharray="3 2.500"/><path d="M4 21L20 5" stroke="#ff8a80" stroke-width="2.400"/>`;

export function wrapGlyph(wrap: Wrap | null, paint: Paint = 0, size = 22): HTMLElement {
  if (!wrap) return glyph(svg(BARE, size, "déballé"));
  return glyph(svg(wrapBody(wrap, paint ? PAINT_HEX[paint] : WRAP_HEX[wrap]), size, wrap === "crate" ? "caisse" : wrap === "barrel" ? "tonneau" : "sac"));
}
function supplyBody(s: Supply): string {
  if (s === "crate" || s === "barrel" || s === "sack") return wrapBody(s, WRAP_HEX[s]);
  if (s === "water") return path("M12 3c4 6 7 9 7 12a7 7 0 01-14 0c0-3 3-6 7-12z", "#6fd0ff");
  if (s === "ink") return path("M10 3h4v5l4 3v10H6V11l4-3z", "#6b52b0") + path("M9 3h6v2H9z", "#e0c080");
  if (s === "ribbon") return `<circle cx="11" cy="11" r="8" fill="#ff6fae" ${LINE}/><circle cx="11" cy="11" r="3" fill="#f3e3c3" ${LINE}/>` + path("M16 17l5 1-2 3-5-1z", "#ff6fae");
  const hex = PAINT_HEX[s === "red" ? 1 : s === "blue" ? 2 : 4];
  return path("M5 9h14l-2 12H7z", "#b9b3c9") + path("M5 9c0-2 14-2 14 0 0 2-3 1-3 5 0 2-2.500 2-2.500 0 0-4-8.500-2.500-8.500-5z", hex) + `<path d="M7 7c0-6 10-6 10 0" fill="none" ${LINE}/>`;
}
export function supplyGlyph(s: Supply, size = 22): HTMLElement {
  return glyph(svg(supplyBody(s), size, SUPPLY_NAMES[s]));
}
export const TRACK = (d: string) => `<path d="${d}" fill="none" stroke="#2a2038" stroke-width="5" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#e8a92c" stroke-width="2.600" stroke-linecap="round"/>`;
const ARCH = (beam: string) => path("M3 21V5h18v16h-3V8H6v13z", beam);
const MAKES: Record<Make, string> = {
  wash: ARCH("#3f7fe8") + `<g transform="translate(6 8) scale(.52)">${DROP_BODY}</g>` + path("M8 13h2v8H8zM14 13h2v8h-2z", "#bfe6ff"),
  join: ARCH("#c8743a") + path("M7.500 14h4.500v6H7.500zM13 14h4.500v6H13z", "#e8a92c") + `<path d="M12 8v6M9 11h6" stroke="#fff1a8" stroke-width="2.200" stroke-linecap="round"/>`,
  belt: path("M3 9h18v7H3z", "#5b4a82") + `<path d="M8 9v7M13 9v7M18 9v7" ${LINE}/>` + path("M2 7h20v2H2zM2 16h20v2H2z", "#e8a92c"),
  slide: TRACK("M3 5h4c6 0 5 14 11 14h3"),
  drop: TRACK("M3 3h3c7 0 3 18 12 18h3"),
  dive: TRACK("M3 2h4c6 0 3 20 7 20h7"),
  hill: TRACK("M2 19c6 0 5-13 10-13s4 13 10 13"),
  twist: TRACK("M2 17c7 2 6-11 10-11s3 11-1 11-2-11 3-11 3 11 8 11"),
  elevator: TRACK("M12 22V4M6 10l6-6 6 6"),
  lift: TRACK("M3 21h3c9 0 5-18 12-18h3"),
  brake: path("M3 14h18v4H3z", "#8a6db0") + path("M5 8h4v6H5zM10 8h4v6h-4zM15 8h4v6h-4z", "#e2483d"),
  launch: path("M3 6l7 6-7 6zM10 6l7 6-7 6z", "#ffe14a") + `<path d="M19 8h3M19 12h3M19 16h3" stroke="#e2483d" stroke-width="2"/>`,
  jump: path("M3 16h18v3H3z", "#e2483d") + `<path d="M6 19v3M18 19v3" ${LINE}/><path d="M5 13C8 1 16 1 19 13" fill="none" stroke="#fff1a8" stroke-width="2.400" stroke-dasharray="1.500 3.500" stroke-linecap="round"/>`,
  loop: TRACK("M2 21h10a5 5 0 1 0-1 0h11"),
  bigloop: TRACK("M2 22h10a9 9.500 0 1 0-1 0h11"),
  unwrap: ARCH("#8a6db0") + path("M11 8h2v4l3 2v5h-2v-4h-4v4H8v-5l3-2z", "#e8a92c"),
  pack: ARCH("#c8743a") + path("M11 8h2v3h3v3H8v-3h3z", "#b9b3c9") + path("M9 16h6v5H9z", "#c79a62"),
  paint: ARCH("#b9b3c9") + path("M8 11h2.500v10H8zM13.500 11H16v10h-2.500z", "#3f7fe8") + `<circle cx="12" cy="13" r="1.600" fill="#e2483d"/>`,
  stamp: ARCH("#5b4a82") + path("M10.500 8h3v5H16v3H8v-3h2.500z", "#e2483d") + path("M9 18h6v3H9z", "#ffe14a"),
  ribbon: ARCH("#e88ab8") + `<g transform="translate(5 8) scale(.58)">${BOW}</g>`,
};
export function makeGlyph(make: Make, size = 22): HTMLElement {
  return glyph(svg(MAKES[make], size, MAKE_NAMES[make]));
}
/** A drawing of another game that plays on these lines, made as these are. */
export const sketch = (body: string, size: number, title: string): HTMLElement => glyph(svg(body, size, title));
const safe = (url: string) => url.replace(/[&"<>]/g, (c) => `&#${c.charCodeAt(0)};`);
const image = (url: string | undefined, x: number, y: number, s: number) =>
  url ? `<image href="${safe(url)}" x="${x}" y="${y}" width="${s}" height="${s}"/>` : `<circle cx="${x + s / 2}" cy="${y + s / 2}" r="${s / 3}" fill="#f6f1ff" ${LINE}/>`;
/** A parcel as it is: the thing on its wrap, with its star and ribbon, its mud, and what is tied on it. */
export function parcelGlyph(parcel: Parcel, iconUrl?: string, size = 24, withUrl?: string): HTMLElement {
  if (parcel.item[0] === "@") return supplyGlyph(parcel.item.slice(1) as Supply, size);
  const title = parcel.item, mud = parcel.dirty ? MUD : "", tied = parcel.with ? image(withUrl, 12, 0, 12) : "";
  if (!parcel.wrap) return glyph(svg(image(iconUrl, 2, 2, 20) + mud + tied, size, title));
  const body = wrapBody(parcel.wrap, parcel.dirty ? MUD_HEX : parcel.paint ? PAINT_HEX[parcel.paint] : WRAP_HEX[parcel.wrap]);
  const marks = (parcel.stamp ? `<g transform="translate(-1 -1) scale(.5)">${STAR}</g>` : "") + (parcel.ribbon ? `<g transform="translate(12 -2) scale(.5)">${BOW}</g>` : "");
  return glyph(svg(body + image(iconUrl, 5, 7, 14) + mud + marks + tied, size, title));
}
/** The small marks of what a door asks, without the thing; `withUrl`: the icon of what must be tied on. */
export function wantBadges(want: Want, size = 13, wrap = true, withUrl?: string): HTMLElement {
  const el = glyph("");
  if (!wrap) { /* the mark shows it */ }
  else if (want.wrap !== undefined) el.append(wrapGlyph(want.wrap, want.paint ?? 0, size));
  else if (want.paint) el.append(glyph(svg(`<circle cx="12" cy="12" r="9" fill="${PAINT_HEX[want.paint]}" ${LINE}/>`, size, "peint")));
  if (want.clean) el.append(glyph(svg(DROP_BODY, size, "lavé")));
  if (want.with) {
    const plus = `<path d="M12 5v14M5 12h14" stroke="#fff1a8" stroke-width="4" stroke-linecap="round"/>`;
    el.append(glyph(svg(withUrl ? plus : path("M3 3h18v18H3z", "#c8743a") + plus, size, "assemblé")));
    if (withUrl) el.append(glyph(svg(image(withUrl, 0, 0, 24), size, want.with)));
  }
  if (want.stamp) el.append(glyph(svg(STAR, size, "tamponné")));
  if (want.ribbon) el.append(glyph(svg(BOW, size, "ruban")));
  if (want.pep) el.append(glyph(`<b style="font:700 ${Math.round(size * 0.75)}px/1 system-ui,sans-serif;color:#ffe14a;white-space:nowrap">⚡${want.pep}</b>`));
  return el;
}
