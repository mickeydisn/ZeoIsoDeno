/** The drawings of the pages: one colour, 24 by 24. The things of the game have their own pictures (libs/web/itemIcons.ts). */

/** Lines. */
const LINES: Record<string, string> = {
  // the sorts picture how a block is laid: shape, way through, end of a wing, against a wall, in a corner...
  body: "M4 4h7v9h9v7H4z",
  // the footprints of the blocks of the places outside the town
  bloc: "M5 5h14v14H5z",
  bloct: "M3 4h18v7h-5.5v9h-7v-9H3z",
  blocx: "M9 3h6v6h6v6h-6v6H9v-6H3V9h6z",
  passage: "M3 20V5h18v15h-6v-6a3 3 0 0 0-6 0v6z",
  head: "M4 6h9l6 6-6 6H4z",
  nook: "M3 3h6v12h12v6H3zM12 5h7v7h-7z",
  slim: "M5 3h7v12h7v6H5z",
  alone: "M8 8h8v8H8zM3 6V3h3M18 3h3v3M21 18v3h-3M6 21H3v-3",
  grow: "M3 13h8v8H3zM13 13h8v8h-8zM8 3h8v8H8z",
  gallery: "M9 9h9v9H9zM3 3h18M3 3v18M6 3v3M11 3v3M16 3v3M3 11h3M3 16h3",
  path: "M7 3L4 21M13 3l-1 18M16 12h5v5h-5z",
  thing: "M12 3l2.6 5.6 6 .7-4.4 4.2 1.2 6-5.4-3-5.4 3 1.2-6L3.4 9.3l6-.7z",
  patches: "M3 4h8v7H3zM11 7h8v7h-8zM5 15h8v6H5z",
  yard: "M3 20h18M5 20V8M12 20V8M19 20V8M3 11h18M3 16h18",
  court: "M4 4h16v16H4zM9 9h6v6H9z",
  hands: "M7 12V6a1.5 1.5 0 0 1 3 0v5V4a1.5 1.5 0 0 1 3 0v7V5a1.5 1.5 0 0 1 3 0v8l2-2a1.5 1.5 0 0 1 2 2l-5 7a5 5 0 0 1-8-3z",
  porters: "M11 5a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 9l-2 6 4 6M11 15l-4 6M8 12l5-3 4 4M4 6h4v4H4z",
  work: "M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3",
  grove: "M12 3l6 8h-3l4 6H5l4-6H6zM12 17v4",
  study: "M11 4a7 7 0 1 0 0 14 7 7 0 1 0 0-14M16 16l5 5",
  link: "M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4",
  close: "M5 5l14 14M19 5L5 19",
  prev: "M15 4l-8 8 8 8",
  next: "M9 4l8 8-8 8",
  garden: "M12 21v-9M12 12c0-4-3-7-8-7 0 4 3 7 8 7zm0 2c0-4 3-7 8-7 0 4-3 7-8 7z",
  decor: "M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z",
  lone: "M12 21s6-6 6-11a6 6 0 0 0-12 0c0 5 6 11 6 11zM12 8a2 2 0 1 0 0 4 2 2 0 1 0 0-4",
  key: "M14 10a5 5 0 1 0-4 4l1 1h3v3h3v3h4v-4zM8 8h.01",
  redo: "M20 11a8 8 0 1 0-2 6M20 4v7h-7",
};
/** Filled shapes, seen from far: the kinds of quarter and what a research gives. */
const SHAPES: Record<string, string> = {
  research: "M2 4.5C5.5 3.5 9 4 11.2 6v14C9 18.2 5.500 17.700 2 18.500zM22 4.500C18.500 3.500 15 4 12.800 6v14c2.200-1.800 5.700-2.300 9.200-1.500z",
  craft: "M5 3h10l4 3.500V9h-4.500V8H13v13H9V8H5z",
  harvest: "M12 1.500 18 9h-3l5 7h-6.500v6h-3v-6H4l5-7H6z",
  mine: "M3 9C7 3.500 17 3.500 21 9c-2.500-1.700-5-2.500-7.500-2.700V22h-3V6.300C8 6.500 5.500 7.300 3 9z",
  farm: "M12 2 21 7v14h-5v-8H8v8H3V7zM9.500 14.500h5V21h-5zM10 6.500h4v3h-4z",
  store: "M3 3h18v5H3zM4 9.500h16V21H4zM9 12v2.500h6V12z",
  home: "M12 2.500 23 12h-3v9h-5.500v-6h-5v6H4v-9H1z",
  town: "M12 2 22 7.500V9H2V7.500zM4 10.500h3V18H4zM10.500 10.500h3V18h-3zM17 10.500h3V18h-3zM2 19.500h20V22H2z",
  bonus: "M12 2l3 6.700 7.200.8-5.400 4.900 1.500 7.200L12 18l-6.300 3.600 1.500-7.200L1.800 9.500 9 8.700z",
  map: "M12 2a7 7 0 0 1 7 7c0 5-7 13-7 13S5 14 5 9a7 7 0 0 1 7-7zM12 6.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z",
  bed: "M2 5h2.500v7H10V8h8a4 4 0 0 1 4 4v7h-2.500v-3h-15v3H2zM5.500 8h3v3h-3z",
  seat: "M3 9h18v3H3zM5 13.500h2.500V20H5zM16.500 13.500H19V20h-2.500zM3 4.500h18v3H3z",
  bag: "M8 6a4 4 0 0 1 8 0h2.500L21 21H3L5.500 6zM10 6h4a2 2 0 0 0-4 0z",
  size: "M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM16 13h2.500v3H21v2.500h-2.500v3H16v-3h-3V16h3z",
  worker: "M12 2a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 22v-4c0-4 3.500-6 8-6s8 2 8 6v4z",
};

export function icon(name: string): SVGSVGElement {
  const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"), path = document.createElementNS(NS, "path"), full = SHAPES[name];
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", full ? "i full" : "i");
  svg.setAttribute("aria-hidden", "true");
  path.setAttribute("d", full ?? LINES[name] ?? LINES.decor);
  if (full) path.setAttribute("fill-rule", "evenodd");
  svg.append(path);
  return svg;
}

/** The sort "garden" (a field in pieces) has another picture than a court. */
export const sortIcon = (sort: string) => icon(sort === "garden" ? "patches" : sort);
