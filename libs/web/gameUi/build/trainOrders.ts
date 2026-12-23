/** The order of a train at one stop, changed by one click on its picture. Pure. */
import type { Stop } from "@iso-engine/game/trainTypes.ts";

/** The waits offered; a click on the clock goes to the next one. */
const WAITS = [10, 30, 60];

export const ORDERS: { until: Stop["until"]; picture: string; text: string }[] = [
  { until: "full", picture: "▮", text: "Partir plein" },
  { until: "empty", picture: "▯", text: "Partir vide" },
  { until: "time", picture: "◷", text: "Attendre" },
];

export const orderStop = (stops: Stop[], i: number, until: Stop["until"]): Stop[] =>
  stops.map((s, n) => {
    if (n !== i) return s;
    if (until !== "time") return { station: s.station, until };
    const next = s.until === "time" ? WAITS[(WAITS.indexOf(s.seconds ?? WAITS[0]) + 1) % WAITS.length] : WAITS[0];
    return { station: s.station, until, seconds: next };
  });
