/**
 * How the store checks the files of the recipe compiler (iso-config/generator-building-recipe/):
 * the catalogue of layouts, the banana3 roles and the themes. Written by hand.
 */
import { isObject } from "@iso-engine/core/json.ts";
import { type Catalogue, catalogueRecipes } from "@iso-engine/generator/building/recipe/catalogue.ts";
import { joinErrors, jsonText } from "../config/handler.ts";
import type { DomainHandler } from "../config/store.ts";

type Loose = Record<string, unknown>;
const record = (v: unknown): Loose => (isObject(v) ? v as Loose : {});
const text = (v: unknown) => typeof v === "string" && v !== "";
const texts = (v: unknown) => Array.isArray(v) && v.every(text);

function catalogueProblems(value: unknown): string[] {
  if (!Array.isArray(record(value).layouts)) return ["layouts: a list"];
  try {
    catalogueRecipes(value as Catalogue);
    return [];
  } catch (error) {
    return [(error as Error).message];
  }
}

function rolesProblems(value: unknown): string[] {
  const roles = record(record(value).roles), out: string[] = [];
  if (!Object.keys(roles).length) return ["roles: none"];
  for (const [name, role] of Object.entries(roles)) {
    const r = record(role), styles = Object.entries(record(r.styles));
    if (!Number.isInteger(r.keyR)) out.push(`${name}.keyR: a whole number`);
    if (!styles.length) out.push(`${name}.styles: none`);
    for (const [style, tags] of styles) {
      for (const [tag, rows] of Object.entries(record(tags))) {
        if (!texts(rows) || !(rows as string[]).length) out.push(`${name}.${style}.${tag}: a list of rows`);
      }
    }
  }
  return out;
}

function themeProblems(name: string, value: unknown): string[] {
  const t = record(value), walls = record(t.walls), out: string[] = [];
  const need = (ok: boolean, what: string) => ok || out.push(what);
  need(t.id === name, `id: "${name}" (the file name)`);
  need(text(t.label), "label: a text");
  need(text(walls.style) && texts(walls.ground) && texts(walls.upper), "walls: { style, ground, upper }");
  for (const k of ["roof", "fence"]) need(text(record(t[k]).style) && texts(record(t[k]).tags), `${k}: { style, tags }`);
  for (const k of ["block", "door", "props"]) need(texts(t[k]), `${k}: a list`);
  need(t.gate === "arch" || t.gate === "open", `gate: "arch" or "open"`);
  need(texts(record(t.tunnel).path), "tunnel.path: a list");
  if (t.crops !== undefined) need(texts(t.crops), "crops: a list");
  return out;
}

const handler = (problemsOf: (name: string, value: unknown) => string[]): DomainHandler => ({
  prepare(name, value) {
    const problems = problemsOf(name, value);
    return problems.length ? { error: joinErrors(problems) } : { text: jsonText(value) };
  },
});

export const RECIPE_HANDLERS = {
  "generator-building-theme": handler(themeProblems),
  "generator-building-recipe": handler((name, value) =>
    name === "catalogue"
      ? catalogueProblems(value)
      : name === "banana3-roles"
      ? rolesProblems(value)
      : ["not a file of the recipe compiler (catalogue, banana3-roles)"]
  ),
};
