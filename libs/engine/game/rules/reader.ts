/** The small readers of a rules file: each value checked, a problem listed, a default given. */
import { isObject } from "../../core/json.ts";
import { type Stack } from "../types.ts";

// ---------- small readers ----------


export class Reader {
  problems: string[] = [];

  bad(where: string, why: string) {
    this.problems.push(`${where}: ${why}`);
  }

  num(v: unknown, where: string, def: number, min = -Infinity, max = Infinity): number {
    if (typeof v === "number" && Number.isFinite(v) && v >= min && v <= max) return v;
    this.bad(where, `expected a number between ${min} and ${max}, got ${JSON.stringify(v)}; using ${def}`);
    return def;
  }

  str(v: unknown, where: string, def = ""): string {
    if (typeof v === "string" && v.length > 0) return v;
    this.bad(where, `expected a text, got ${JSON.stringify(v)}`);
    return def;
  }

  /** A text that may be missing (kept as ""). */
  optStr(v: unknown, where: string): string {
    if (v === undefined || v === "") return "";
    return typeof v === "string" ? v : this.str(v, where);
  }

  list(v: unknown, where: string): unknown[] {
    if (Array.isArray(v)) return v;
    this.bad(where, "expected a list");
    return [];
  }

  /** A list of `{ id, n }` whose ids are known (`ids`) and n is a whole number >= 1. */
  stacks(v: unknown, where: string, ids: Set<string>): Stack[] {
    const out: Stack[] = [];
    this.list(v, where).forEach((e, i) => {
      const w = `${where}[${i}]`;
      if (!isObject(e)) return this.bad(w, "expected { id, n }");
      const id = this.str(e.id, `${w}.id`);
      if (!ids.has(id)) return this.bad(w, `unknown item "${id}"`);
      const n = this.num(e.n, `${w}.n`, 1, 1, 100000);
      out.push({ id, n: Math.floor(n) });
    });
    return out;
  }
}
