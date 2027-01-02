/**
 * The pieces of the balance reports: those of the notebook (notebook/page.ts) under their names here, and the marks of a figure.
 * Imported by report.ts, report3.ts and the other parts of report/; prints nothing.
 */
import { html, n1 } from "../../../notebook/page.ts";
export { bars as barres, esc as ech, fold as replie, n0, n1, pairs as paires, table, tiles as tuiles } from "../../../notebook/page.ts";

export const signe = (n: number): string => `${n > 0 ? "+" : n < 0 ? "−" : ""}${n1(Math.abs(n))} %`;

/** Where a figure comes from: read in the games, worked out by a script, or supposed. */
export const M = '<span class="o m">mesuré</span>', C = '<span class="o c">calculé</span>', S = '<span class="o s">supposé</span>';

export const page = html;
