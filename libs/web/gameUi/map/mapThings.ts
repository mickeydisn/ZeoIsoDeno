/** The places shown on the maps: the camp, the towns, what was found. */
import { MARK_NAME, MARK_SIGN, type MapData } from "./mapData.ts";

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
    { id: "camp", kind: "camp", name: "Le camp", what: "Ton village", x: d.home.x, y: d.home.y, sign: "★", color: "#ffd36b" },
    ...d.towns.map((t) => ({ id: `town:${t.id}`, kind: "town" as const, name: t.name, what: `Ville de niveau ${t.level}`, x: t.x, y: t.y, sign: "⬟", color: "#f1efea" })),
    ...d.marks.map((m) => ({ id: m.id, kind: m.kind, name: m.from ? `${m.name} · âge ${m.from}` : m.name, what: `${MARK_NAME[m.kind]}${m.found ? " (trouvé)" : ""}`, x: m.x, y: m.y, sign: MARK_SIGN[m.kind], color: m.from ? "#9a9a94" : m.found ? "#bfe79a" : "#ffad94", ...(m.from ? { from: m.from } : {}) })),
  ];
}
