/** HTML helpers of the views: every text escaped, every number finite (a missing one reads "—"). Pure. */
import type { FlagCode } from "../model/resources.ts";

export const esc = (v: unknown): string =>
  String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** A number with French separators, digits at most `digits`; "—" when it is not finite. */
export function fmt(n: number | null | undefined, digits = 1): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  return n.toLocaleString("fr-FR", { maximumFractionDigits: digits });
}

export const FLAG_LABEL: Record<FlagCode, string> = {
  noSource: "Personne ne le fait",
  noUse: "Personne ne s'en sert",
  usedBeforeObtainable: "Utilisé avant d'être obtenable",
  onlyOneOffUse: "Une seule fois (coût fixe)",
  sourceExhaustible: "Source qui s'épuise",
};

export const VIA_LABEL: Record<string, string> = {
  workshop: "atelier",
  recipe: "recette",
  fuel: "carburant",
  seeds: "graines (plantation)",
  food: "repas du village",
  build: "construction",
  research: "recherche",
  launch: "fusée",
  part: "pièce",
};

/** A table: the headers, then the rows (already escaped cells). */
export const table = (headers: string[], rows: string[][], cls = ""): string =>
  `<table class="${cls}"><thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

/** A table whose rows are already built (`<tr>` strings). */
export const htmlTable = (headers: string[], trs: string[], cls = ""): string =>
  `<table class="${cls}"><thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${trs.join("")}</tbody></table>`;

/** A list of the notes of the "Hypothèses" panel and the other panels. */
export const panel = (title: string, body: string, open = false): string =>
  `<details class="panel"${open ? " open" : ""}><summary>${esc(title)}</summary>${body}</details>`;
