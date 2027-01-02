/// <reference lib="dom" />
/**
 * The icon set of the interface, drawn for it: flat shapes, few colours, light from the left, a dark edge.
 * One viewBox (48 x 48), one weight of line: they go with the low poly pictures of the game. No emoji.
 */

const INK = "#26262b";
const EDGE = `stroke="${INK}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"`;
/** A filled shape with the dark edge. */
const p = (fill: string, d: string) => `<path d="${d}" fill="${fill}" ${EDGE}/>`;
/** A light or dark facet, without edge. */
const f = (fill: string, d: string) => `<path d="${d}" fill="${fill}"/>`;
/** A line alone. */
const l = (color: string, d: string, w = 4) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
/** A light line with a dark edge: the arrows. */
const arrow = (d: string, color = "#fff") => l(INK, d, 9) + l(color, d, 4.6);

const WOOD = "#b9773f", WOOD_D = "#8d5529", STEEL = "#dfe5ea", STEEL_D = "#9aa6b2", RED = "#e0573f", GREEN = "#69b955", BLUE = "#4fa3d9", GOLD = "#ffc94a", PAPER = "#f6e7c4", PAPER_D = "#dcc393";

const SHAPES = {
  // ---- the mayor: none, his advice, alone ----
  mayor_off: p(STEEL_D, "M16 14 Q16 6 24 6 Q32 6 32 14 Q32 22 24 22 Q16 22 16 14 Z") + p(STEEL_D, "M8 43 Q8 25 24 25 Q40 25 40 43 Z") + arrow("M9 9 L39 41", RED),
  mayor_advice: p(PAPER, "M5 8 L43 8 L43 32 L24 32 L12 43 L13 32 L5 32 Z") + p(GOLD, "M24 12 Q31 12 31 18 Q31 21 28 23 L28 26 L20 26 L20 23 Q17 21 17 18 Q17 12 24 12 Z"),
  mayor_auto: p(GOLD, "M19 4 L29 4 L30 10 L35 12 L40 8 L46 17 L41 21 L41 27 L46 31 L40 40 L35 36 L30 38 L29 44 L19 44 L18 38 L13 36 L8 40 L2 31 L7 27 L7 21 L2 17 L8 8 L13 12 L18 10 Z") + p(GREEN, "M18 15 L34 24 L18 33 Z"),
  // ---- tabs ----
  terrain: p(GREEN, "M3 36 L14 22 L24 28 L33 14 L45 36 L24 46 Z") + f("#8fd17c", "M14 22 L24 28 L19 33 L9 29 Z M33 14 L38 23 L31 27 L27 23 Z") + l(INK, "M14 22 L24 28 L33 14", 2.6),
  ground_raise: p(GREEN, "M3 34 L24 25 L45 34 L24 44 Z") + arrow("M24 30 L24 7 M15 15 L24 6 L33 15"),
  ground_lower: p(WOOD, "M3 30 L24 21 L45 30 L24 40 Z") + arrow("M24 9 L24 38 M15 30 L24 39 L33 30"),
  ground_flatten: p(GREEN, "M3 29 L24 19 L45 29 L24 39 Z") + p("#4c8f3d", "M3 29 L24 39 L45 29 L45 35 L24 45 L3 35 Z") + arrow("M11 10 L37 10"),
  ground_smooth: p(GREEN, "M3 36 Q14 14 24 26 T45 22 L45 36 L24 45 Z") + arrow("M8 17 Q18 3 28 12 T42 8"),
  ground_paint: p(WOOD, "M28 24 L40 6 L45 10 L34 28 Z") + p(STEEL, "M22 22 L35 30 L31 35 L18 28 Z") + p(RED, "M18 28 L31 35 Q27 45 7 43 Q17 38 18 28 Z"),
  bridge: p(BLUE, "M3 34 L45 34 L45 43 L3 43 Z") + p(STEEL, "M3 34 L3 22 Q24 6 45 22 L45 34 L37 34 Q36 22 24 21 Q12 22 11 34 Z") + l(STEEL_D, "M9 24 Q24 12 39 24", 2.6),
  build: p(WOOD, "M20 20 L27 27 L13 42 L6 35 Z") + f(WOOD_D, "M24 24 L27 27 L13 42 L10 38 Z") + p(STEEL, "M17 13 L27 5 L43 21 L35 31 Z") + f(STEEL_D, "M35 13 L43 21 L35 31 L28 24 Z") + l(INK, "M17 13 L27 5 L43 21 L35 31 Z", 2.6),
  path: p(GREEN, "M4 30 L24 18 L44 30 L24 42 Z") + p("#4c8f3d", "M4 30 L24 42 L44 30 L44 34 L24 46 L4 34 Z") + p("#e3bd7d", "M12 34.8 L32 22.8 L37 25.8 L17 37.8 Z") + p(RED, "M24 5 L36 10 L24 15 Z") + l(INK, "M24 5 L24 24", 3),
  bag: p(WOOD_D, "M16 14 Q16 5 24 5 Q32 5 32 14 L28 14 Q28 9 24 9 Q20 9 20 14 Z") + p(WOOD, "M9 14 L39 14 L42 40 L38 44 L10 44 L6 40 Z") + f("#d6934f", "M11 16 L20 16 L19 42 L11 42 L8 39 Z") + p(PAPER_D, "M8 14 L40 14 L38 26 L24 30 L10 26 Z") + p(GOLD, "M20 25 L28 25 L28 34 L20 34 Z"),
  know: p(STEEL, "M18 5 L30 5 L30 9 L28 9 L28 19 L41 39 L38 44 L10 44 L7 39 L20 19 L20 9 L18 9 Z") + f(BLUE, "M17 27 L31 27 L38.6 39 L36.8 42 L11.2 42 L9.4 39 Z") + f("#8fd0f2", "M17 27 L23 27 L17 42 L11.2 42 L9.4 39 Z") + l("#fff", "M25 33 L25 33.1 M30 38 L30 38.1", 4),
  quest: p(PAPER, "M12 6 L38 6 L38 38 Q38 43 33 43 L12 43 Z") + p(PAPER_D, "M12 6 Q6 6 6 12 L6 15 L12 15 Z") + p(PAPER_D, "M16 37 L42 37 Q42 43 36 43 L12 43 Q16 42 16 37 Z") + l("#8a6f45", "M18 15 L32 15 M18 30 L27 30", 3) + l(RED, "M17.5 22 L21 25.5 L29 19", 4),
  town: p("#c98a4b", "M4 26 L22 26 L22 43 L4 43 Z") + p(RED, "M1.5 27 L13 14 L24.500 27 Z") + p(PAPER, "M22 21 L43 21 L43 43 L22 43 Z") + f(PAPER_D, "M34 21 L43 21 L43 43 L34 43 Z") + p("#4a86b8", "M19 22 L32.500 6 L46 22 Z") + p(WOOD_D, "M28 32 L35 32 L35 43 L28 43 Z") + p(GOLD, "M9 31 L15 31 L15 37 L9 37 Z"),
  map: p(PAPER, "M4 11 L17 6 L17 38 L4 43 Z") + p(PAPER_D, "M17 6 L31 11 L31 43 L17 38 Z") + p(PAPER, "M31 11 L44 6 L44 38 L31 43 Z") + l(BLUE, "M8 17 Q15 20 12 27 T22 33", 3.5) + l(RED, "M33 20 L40 27 M40 20 L33 27", 4),
  view: p("#fff", "M3 24 Q13 9 24 9 Q35 9 45 24 Q35 39 24 39 Q13 39 3 24 Z") + p(BLUE, "M24 14.500 A9.500 9.500 0 1 1 23.990 14.500 Z") + f(INK, "M24 19.500 A4.500 4.500 0 1 1 23.990 19.500 Z") + f("#fff", "M20.500 17.500 A2.300 2.300 0 1 1 20.490 17.500 Z"),
  create: p(WOOD, "M30 5 L43 18 L25 33 L16 24 Z") + f(WOOD_D, "M37 12 L43 18 L25 33 L21 29 Z") + p(STEEL, "M17 22 L27 32 L23 36 L13 26 Z") + p("#b56bd6", "M13 26 L23 36 Q18 45 4 44 Q9 38 8 33 Q8 28 13 26 Z"),
  play: p(GREEN, "M12 6 L41 24 L12 42 Z") + f("#93d67f", "M15 11.500 L24 17 L15 30 Z"),
  // ---- tools ----
  rotate: arrow("M38 18 A15 15 0 1 0 39 28") + arrow("M39 8 L38.500 18.500 L28 18"),
  line: p(GOLD, "M4 28 L13 22.500 L22 28 L13 33.500 Z") + p(GOLD, "M15 21 L24 15.500 L33 21 L24 26.500 Z") + p(GOLD, "M26 14 L35 8.500 L44 14 L35 19.500 Z") + arrow("M20 41 L41 28.500 M33 28 L41.500 28 L38 36"),
  copy: p(STEEL_D, "M6 5 L30 5 L30 33 L6 33 Z") + p("#fff", "M17 14 L42 14 L42 43 L17 43 Z") + l("#8d98a3", "M23 23 L36 23 M23 29 L36 29 M23 35 L31 35", 3),
  undo: arrow("M9 18 L30 18 Q41 18 41 29 Q41 40 30 40 L20 40") + arrow("M18 8 L8.500 18 L18 28"),
  redo: arrow("M39 18 L18 18 Q7 18 7 29 Q7 40 18 40 L28 40") + arrow("M30 8 L39.500 18 L30 28"),
  close: arrow("M11 11 L37 37 M37 11 L11 37"),
  erase: p("#f08a9b", "M8 28 L27 8 L42 22 L24 42 L18 42 Z") + p("#fff", "M8 28 L16 19.500 L31 34 L24 42 L18 42 Z") + l(INK, "M18 43 L43 43", 3),
  search: l(INK, "M30 30 L41 41", 10) + l(WOOD, "M31 31 L41 41", 5.500) + p("#bfe3f5", "M20 6 A14 14 0 1 1 19.990 6 Z") + l("#fff", "M12.500 18 Q14 12.500 19 12", 3),
  plus: arrow("M24 9 L24 39 M9 24 L39 24"),
  minus: arrow("M9 24 L39 24"),
  pause: p("#fff", "M11 8 L20 8 L20 40 L11 40 Z") + p("#fff", "M28 8 L37 8 L37 40 L28 40 Z"),
  gear: p(STEEL_D, "M20 4 L28 4 L29.500 10 L35 13 L41 11 L45 18 L40.500 22 L40.500 27 L45 31 L41 38 L35 36 L29.500 39 L28 44 L20 44 L18.500 39 L13 36 L7 38 L3 31 L7.500 27 L7.500 22 L3 18 L7 11 L13 13 L18.500 10 Z") + p("#4d5661", "M24 17 A7.500 7.500 0 1 1 23.990 17 Z"),
  effects: p(GOLD, "M20 6 L25 19 L38 24 L25 29 L20 42 L15 29 L2 24 L15 19 Z") + f("#ffe49a", "M20 12 L20 24 L8 24 L16.500 20.500 Z") + p("#fff", "M38 5 L40 10 L45 12 L40 14 L38 19 L36 14 L31 12 L36 10 Z"),
  help: p(BLUE, "M24 4 A20 20 0 1 1 23.990 4 Z") + l("#fff", "M17.500 18.500 Q18 12.500 24 12.500 Q30.500 12.500 30.500 18.500 Q30.500 23 24 25 L24 28.500", 4.600) + l("#fff", "M24 35.500 L24 35.600", 5.500),
  book: p(RED, "M7 8 L22 8 L24 11 L26 8 L41 8 L41 41 L26 41 L24 43 L22 41 L7 41 Z") + p(PAPER, "M11 6 L22 7 L24 10 L24 38 L11 36 Z") + p(PAPER_D, "M37 6 L26 7 L24 10 L24 38 L37 36 Z") + l("#8a6f45", "M15 14 L20 15 M15 20 L20 21 M28.500 15 L33 14 M28.500 21 L33 20", 2.500),
  people: p("#e9b78c", "M16 7 A7 7 0 1 1 15.990 7 Z") + p(GREEN, "M4 41 Q4 23 16 23 Q28 23 28 41 Z") + p("#d49a6a", "M33 11 A6.500 6.500 0 1 1 32.990 11 Z") + p(BLUE, "M22 43 Q22 26 33 26 Q44 26 44 43 Z"),
  chart: p("#fff", "M5 5 L43 5 L43 43 L5 43 Z") + p(GREEN, "M11 27 L18 27 L18 37 L11 37 Z") + p(GOLD, "M21 19 L28 19 L28 37 L21 37 Z") + p(RED, "M31 11 L38 11 L38 37 L31 37 Z"),
  train: p(RED, "M5 14 L20 14 L20 8 L38 8 L38 34 L5 34 Z") + p("#bfe3f5", "M25 13 L34 13 L34 22 L25 22 Z") + p(INK, "M9 6 L16 6 L15 14 L10 14 Z") + p(GOLD, "M12 30 A5.500 5.500 0 1 1 11.990 30 Z") + p(GOLD, "M31 30 A5.500 5.500 0 1 1 30.990 30 Z"),
  depot: p(STEEL, "M5 22 L24 7 L43 22 L43 43 L5 43 Z") + p(RED, "M2 23 L24 4 L46 23 L42 27 L24 12 L6 27 Z") + p(INK, "M14 43 L14 30 Q24 19 34 30 L34 43 Z") + l(GOLD, "M20 43 L22 31 M28 43 L26 31", 2.6),
  signal_block: p(STEEL, "M20 30 L28 30 L28 45 L20 45 Z") + p(INK, "M13 4 L35 4 L35 31 L13 31 Z") + p(RED, "M24 8 A5 5 0 1 1 23.990 8 Z") + p(GREEN, "M24 19 A5 5 0 1 1 23.990 19 Z"),
  signal_path: p(STEEL, "M20 30 L28 30 L28 45 L20 45 Z") + p(INK, "M24 3 L40 17 L24 31 L8 17 Z") + p(GOLD, "M24 11 A6 6 0 1 1 23.990 11 Z"),
  rocket: p("#fff", "M24 3 Q34 12 33 32 L15 32 Q14 12 24 3 Z") + p(RED, "M15 22 L6 34 L15 34 Z M33 22 L42 34 L33 34 Z") + p(BLUE, "M24 14 A4.500 4.500 0 1 1 23.990 14 Z") + p(GOLD, "M18 33 L30 33 L24 45 Z"),
  order: p(WOOD, "M7 9 L41 9 L41 44 L7 44 Z") + p(PAPER, "M12 14 L36 14 L36 40 L12 40 Z") + p(STEEL, "M17 5 L31 5 L31 13 L17 13 Z") + l("#8a6f45", "M17 21 L31 21 M17 27 L31 27 M17 33 L25 33", 3),
  go: p(RED, "M24 3 Q39 3 39 18 Q39 29 24 45 Q9 29 9 18 Q9 3 24 3 Z") + p("#fff", "M24 12 A6 6 0 1 1 23.990 12 Z"),
  lock: l(INK, "M15 23 L15 15 Q15 7 24 7 Q33 7 33 15 L33 23", 7.500) + l(STEEL, "M15 23 L15 15 Q15 7 24 7 Q33 7 33 15 L33 23", 3) + p(GOLD, "M9 21 L39 21 L39 43 L9 43 Z") + l(INK, "M24 30 L24 35", 4.500),
  check: l(INK, "M9 25 L20 36 L40 13", 10.500) + l("#7ddc66", "M9 25 L20 36 L40 13", 5.500),
  warn: p(GOLD, "M24 5 L45 42 L3 42 Z") + l(INK, "M24 18 L24 29", 4.500) + l(INK, "M24 35.500 L24 35.600", 5),
  info: p("#fff", "M24 5 A19 19 0 1 1 23.990 5 Z") + l(INK, "M24 22 L24 34", 4.600) + l(INK, "M24 14.500 L24 14.600", 5.500),
  // ---- the creative tools ----
  left: arrow("M30 10 L16 24 L30 38"),
  right: arrow("M18 10 L32 24 L18 38"),
  home: p("#fff", "M10 22 L38 22 L38 43 L10 43 Z") + p(RED, "M3 25 L24 6 L45 25 L40 28 L24 14 L8 28 Z") + p(WOOD, "M20 30 L28 30 L28 43 L20 43 Z"),
  person: p("#e9b78c", "M24 4 A9 9 0 1 1 23.990 4 Z") + p(BLUE, "M9 44 Q9 24 24 24 Q39 24 39 44 Z") + f("#7cc0e8", "M13 41 Q13 28 22 27 L20 41 Z"),
  bird: p("#fff", "M4 14 Q16 10 24 24 Q32 10 44 14 Q36 18 33 28 Q30 38 24 38 Q18 38 15 28 Q12 18 4 14 Z") + p(GOLD, "M21 36 L27 36 L24 44 Z"),
  plane: p("#fff", "M24 3 Q29 6 28 18 L45 28 L45 33 L28 29 L27 38 L33 43 L15 43 L21 38 L20 29 L3 33 L3 28 L20 18 Q19 6 24 3 Z") + f(RED, "M22 38 L26 38 L30 41.500 L18 41.500 Z"),
  satellite: p("#3f7fc4", "M3 18 L17 18 L17 30 L3 30 Z M31 18 L45 18 L45 30 L31 30 Z") + l("#d8ecff", "M10 19.500 L10 28.500 M38 19.500 L38 28.500", 2) + p(STEEL, "M17 13 L31 13 L31 35 L17 35 Z") + p(GOLD, "M20 35 L28 35 L24 43 Z") + l(INK, "M24 13 L24 5", 3),
  hill: p(STEEL_D, "M3 42 L20 9 L31 28 L35 22 L46 42 Z") + p("#fff", "M20 9 L26.500 20 L21 18 L17 22 L14 20 Z") + p(GREEN, "M3 42 Q14 31 25 36 Q36 41 46 42 Z"),
  raise: p(GREEN, "M4 36 L24 25 L44 36 L24 46 Z") + arrow("M24 31 L24 6 M13 16 L24 5.500 L35 16"),
  lower: p(GREEN, "M4 36 L24 25 L44 36 L24 46 Z") + arrow("M24 5 L24 32 M13 23 L24 33.500 L35 23"),
  steps: p(GREEN, "M4 43 L4 34 L15 34 L15 25 L26 25 L26 16 L37 16 L37 7 L44 7 L44 43 Z") + l("#9ddc88", "M6.500 36 L15 36 M17 27 L26 27 M28 18 L37 18", 3),
  wide: p(GREEN, "M2 28 L24 16 L46 28 L24 40 Z") + p("#d8c9a0", "M8 25 L14 22 L38 34 L32 37 Z M16 20 L22 17 L44 29 L40 32 Z"),
  flat: p(GREEN, "M3 27 L24 15 L45 27 L24 39 Z") + p("#4c8f3d", "M3 27 L24 39 L45 27 L45 32 L24 44 L3 32 Z") + l("#fff", "M12 27 L36 27", 4),
  smooth: p(GREEN, "M3 42 Q8 42 13 30 Q20 12 28 24 Q36 40 45 36 L45 43 L3 43 Z") + l("#d6f7c9", "M8 34 Q14 14 23 14 Q30 14 35 27", 3.500),
  plateau: p("#8d5529", "M9 41 L14 20 L34 20 L39 41 Z") + p(GREEN, "M14 20 L34 20 L37 14 L11 14 Z") + l("#b9773f", "M18 25 L16 37 M30 25 L32 37", 3),
  unlock: l(INK, "M15 23 L15 14 Q15 6 24 6 Q31 6 33 12", 7.500) + l(STEEL, "M15 23 L15 14 Q15 6 24 6 Q31 6 33 12", 3) + p(GREEN, "M9 21 L39 21 L39 43 L9 43 Z") + l(INK, "M24 30 L24 35", 4.500),
  palette: p("#e8c998", "M24 6 Q45 6 45 23 Q45 32 35 31 Q28 30 30 36 Q32 43 23 43 Q4 43 4 25 Q4 6 24 6 Z") + p(RED, "M15 13 A4 4 0 1 1 14.990 13 Z") + p(GOLD, "M28 10 A4 4 0 1 1 27.990 10 Z") + p(BLUE, "M12 26 A4 4 0 1 1 11.990 26 Z") + p(GREEN, "M37 17 A3.500 3.500 0 1 1 36.990 17 Z"),
  bucket: l(INK, "M10 17 Q24 1 38 17", 4) + p(STEEL, "M7 17 L41 17 L36 43 L12 43 Z") + f(STEEL_D, "M29 19 L38.500 19 L34.500 41 L27 41 Z") + p("#b56bd6", "M7 17 Q24 25 41 17 Q24 10 7 17 Z"),
  swirl: arrow("M24 25 Q24 20 29 21 Q35 23 33 30 Q29 38 20 35 Q10 30 13 19 Q18 8 31 10 Q42 14 41 27", "#d79af0"),
  dice: p("#fff", "M24 4 L43 14 L43 34 L24 44 L5 34 L5 14 Z") + f("#d5dbe2", "M24 25 L41.700 15.500 L41.700 33 L24 42.500 Z") + l(INK, "M5 14 L24 24 L43 14 M24 24 L24 44", 2.600) + l(RED, "M24 14 L24.100 14 M14 26 L14.100 26 M14 32 L14.100 32 M34 24 L34.100 24 M34 33 L34.100 33", 5),
  crate: p(WOOD, "M5 13 L43 13 L43 42 L5 42 Z") + l(WOOD_D, "M10 38 L38 17", 5) + l(INK, "M5 21 L43 21 M5 35 L43 35", 2.600) + p("#d6934f", "M5 8 L43 8 L43 14 L5 14 Z"),
  tiles: p(GOLD, "M24 3 L42 12 L24 21 L6 12 Z") + p(BLUE, "M6 17 L22 25 L22 43 L6 35 Z") + p(RED, "M42 17 L26 25 L26 43 L42 35 Z"),
  doc: p("#fff", "M9 4 L29 4 L40 15 L40 44 L9 44 Z") + p(STEEL_D, "M29 4 L29 15 L40 15 Z") + l("#8d98a3", "M16 23 L33 23 M16 30 L33 30 M16 37 L27 37", 3),
  potion: p(WOOD, "M19 3 L29 3 L29 10 L19 10 Z") + p(STEEL, "M18 9 L30 9 L30 18 Q41 23 41 32 Q41 45 24 45 Q7 45 7 32 Q7 23 18 18 Z") + f("#d46be0", "M9.500 30 Q24 25 38.500 30 Q40 43 24 43 Q8 43 9.500 30 Z") + l("#fff", "M18 36 L18 36.100 M28 34 L28 34.100", 4),
  layers: p(STEEL_D, "M4 33 L24 23 L44 33 L24 43 Z") + p(BLUE, "M4 24.500 L24 14.500 L44 24.500 L24 34.500 Z") + p(GREEN, "M4 16 L24 6 L44 16 L24 26 Z"),
  // ---- day, weather, needs ----
  sun: l(INK, "M24 3 L24 45 M3 24 L45 24 M9 9 L39 39 M39 9 L9 39", 7) + l(GOLD, "M24 4 L24 44 M4 24 L44 24 M10 10 L38 38 M38 10 L10 38", 3) + p(GOLD, "M24 12 A12 12 0 1 1 23.990 12 Z") + f("#ffe08a", "M20 16 A5 5 0 1 1 19.990 16 Z"),
  moon: p("#cfd9f2", "M30 5 Q14 8 14 24 Q14 40 32 43 Q24 46 17 43 Q5 38 5 24 Q5 9 19 5 Q25 3.500 30 5 Z") + l(GOLD, "M35 14 L35 20 M32 17 L38 17", 3),
  rain: p("#aebccb", "M12 27 Q4 27 4 19.500 Q4 12 12 12 Q15 5 24 5 Q33 5 35 13 Q44 13 44 20 Q44 27 36 27 Z") + l(BLUE, "M14 33 L11 41 M24 33 L21 43 M34 33 L31 41", 4),
  fog: l(INK, "M8 14 L40 14 M4 24 L44 24 M9 34 L38 34", 8) + l("#d5dde4", "M8 14 L40 14 M4 24 L44 24 M9 34 L38 34", 4),
  snow: l(INK, "M24 5 L24 43 M7.500 14.500 L40.500 33.500 M40.500 14.500 L7.500 33.500", 8) + l("#e9f6ff", "M24 5 L24 43 M7.500 14.500 L40.500 33.500 M40.500 14.500 L7.500 33.500", 4),
  food: p("#fff", "M6 40 L16 30 L20 34 L10 44 Q5 44 6 40 Z") + p("#c96a3b", "M18 14 Q27 3 38 9 Q46 17 36 29 Q29 37 20 34 L15 29 Q12 21 18 14 Z") + f("#e58d58", "M21 16 Q27 9 34 12 Q28 14 23 21 Z"),
  sleep: p(WOOD, "M4 10 L10 10 L10 26 L44 26 L44 41 L38 41 L38 36 L10 36 L10 41 L4 41 Z") + p("#fff", "M11 17 L21 17 L21 26 L11 26 Z") + p(BLUE, "M21 18 L38 18 Q44 18 44 26 L21 26 Z"),
  warmth: p(RED, "M25 3 Q38 15 39 29 Q39 45 24 45 Q9 45 9 30 Q9 22 16 16 Q17 21 20 22 Q19 11 25 3 Z") + f(GOLD, "M25 21 Q32 28 32 34 Q32 42 24 42 Q16 42 16 34 Q16 30 20 27 Q21 30 23 30 Q22 25 25 21 Z"),
} as const;

export type IconName = keyof typeof SHAPES;
export const ICON_NAMES = Object.keys(SHAPES) as IconName[];

/** The drawing as text (tests, `<img>`). */
export const iconSvg = (name: IconName): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" aria-hidden="true">${SHAPES[name]}</svg>`;

/** The drawing as an element; its size is that of its box (`--s`). */
export function icon(name: IconName, cls = ""): HTMLElement {
  const box = document.createElement("span");
  box.className = `ui-ico ${cls}`.trim();
  box.innerHTML = iconSvg(name);
  return box;
}

/** A picture (item, building) shown whole in a square. */
export function picture(url: string, cls = ""): HTMLElement {
  const box = document.createElement("i");
  box.className = `ui-pic ${cls}`.trim();
  box.style.backgroundImage = `url("${url}")`;
  return box;
}
