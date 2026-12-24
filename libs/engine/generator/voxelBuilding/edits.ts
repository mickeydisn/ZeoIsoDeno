/**
 * What may be changed of a single building without touching its code: colours and materials by role, and the
 * numbers its kit already takes. One JSON per building in iso-config/asset-voxel-building/. No file: the recipe
 * as written. Pure.
 */
import { isMaterial, type Material } from "./materials.ts";

export interface BuildingEdit {
  version: number;
  colors: Record<string, string>;
  materials: Record<string, Material>;
  /** A number, or the [min, max] range a variant picks in. */
  params: Record<string, number | [number, number]>;
}

export const emptyEdit = (): BuildingEdit => ({ version: 1, colors: {}, materials: {}, params: {} });

export const isEmptyEdit = (e: BuildingEdit): boolean =>
  !Object.keys(e.colors).length && !Object.keys(e.materials).length && !Object.keys(e.params).length;

export function checkEdit(value: unknown): { conf: BuildingEdit; problems: string[] } {
  const conf = emptyEdit(), problems: string[] = [];
  const v = (value ?? {}) as Partial<Record<keyof BuildingEdit, Record<string, unknown>>>;
  for (const [role, c] of Object.entries(v.colors ?? {})) {
    if (typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c)) conf.colors[role] = c;
    else problems.push(`colors.${role}: "#rrggbb" expected`);
  }
  for (const [role, m] of Object.entries(v.materials ?? {})) {
    if (isMaterial(m)) conf.materials[role] = m;
    else problems.push(`materials.${role}: unknown material`);
  }
  const num = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
  for (const [key, p] of Object.entries(v.params ?? {})) {
    if (num(p)) conf.params[key] = p;
    else if (Array.isArray(p) && p.length === 2 && p.every(num)) conf.params[key] = [p[0] as number, p[1] as number];
    else problems.push(`params.${key}: a number or [min, max] expected`);
  }
  return { conf, problems };
}

/** The stable text of a file. */
export function formatEdit(e: BuildingEdit): string {
  const sorted = <T>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
  return JSON.stringify({ version: 1, colors: sorted(e.colors), materials: sorted(e.materials), params: sorted(e.params) }, null, 2) + "\n";
}
