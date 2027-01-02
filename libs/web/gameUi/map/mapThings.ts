/** The places shown on the maps: the camp, the towns, what was found. */
import { KIND_COLOR, MARK_NAME, MARK_SIGN, type MapData } from "./mapData.ts";

/** What a place is: its sign. */
export type ThingKind = "camp" | "town" | "train" | keyof typeof MARK_SIGN;

export interface Thing {
  id: string;
  kind: ThingKind;
  name: string;
  what: string;
  x: number;
  y: number;
  sign: string;
  color: string;
  /** Not open before this age: a click does nothing. */
  from?: number;
}

export function thingsOf(d: MapData): Thing[] {
  return [
    { id: "camp", kind: "camp", name: "Le camp", what: "Ton village", x: d.home.x, y: d.home.y, sign: "★", color: KIND_COLOR.camp },
    ...d.towns.map((t) => ({ id: `town:${t.id}`, kind: "town" as const, name: t.name, what: `Ville de niveau ${t.level}`, x: t.x, y: t.y, sign: "⬟", color: KIND_COLOR.town })),
    ...d.marks.map((m): Thing => {
      const kind = d.routes.includes(m.id) ? "outpost" : m.kind;
      return { id: m.id, kind, name: m.from ? `${m.name} · âge ${m.from}` : m.name, what: `${MARK_NAME[kind]}${m.found ? " (trouvé)" : ""}`, x: m.x, y: m.y, sign: MARK_SIGN[kind], color: m.from ? "var(--off)" : KIND_COLOR[kind], ...(m.from ? { from: m.from } : {}) };
    }),
  ];
}
