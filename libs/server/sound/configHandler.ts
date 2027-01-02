/**
 * How the store checks and formats the game sounds: the recipes of the Atelier de sons and the pieces of music
 * (morceau-*). The shape only: whether the engine knows every generator of a recipe is checked by
 * libs/web/gameUi/tests/atelier_test.ts (the server cannot import the engine of the page).
 */
import { isObject } from "@iso-engine/core/json.ts";
import { joinErrors } from "../config/handler.ts";
import type { DomainHandler } from "../config/store.ts";

type Loose = Record<string, unknown>;
const record = (v: unknown): Loose => (isObject(v) ? v as Loose : {});
const text = (v: unknown) => typeof v === "string" && v !== "";
const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);
const positive = (v: unknown) => num(v) && (v as number) > 0;

/** The layers (couches), each naming what plays it under `by`. */
function layerProblems(layers: unknown, by: readonly string[]): string[] {
  if (!Array.isArray(layers) || !layers.length) return ["no recipe with layers (couches)"];
  return layers.flatMap((l, i) => by.filter((k) => !text(record(l)[k])).map((k) => `couches[${i}]: no "${k}"`));
}

export function soundShapeProblems(value: unknown): string[] {
  if (!isObject(value)) return ["not a JSON object"];
  const file = value as Loose;
  if (file.type === "morceau") {
    const out = layerProblems(file.couches, ["instrument", "jeu"]);
    for (const k of ["tempo", "sections", "mesures"]) if (!positive(file[k])) out.push(`${k}: a number above 0`);
    return out;
  }
  // a bare recipe pasted from the Atelier is read as a gesture
  const bare = Array.isArray(file.couches);
  const recipe = bare ? file : record(file.recipe);
  const out = layerProblems(recipe.couches, ["gen"]);
  if (recipe.duree !== undefined && !positive(recipe.duree)) out.push("duree: a number above 0");
  if (bare) return out;
  if (!text(file.level)) out.push("level: missing");
  if (file.variants !== undefined && !(Number.isInteger(file.variants) && positive(file.variants))) out.push("variants: a whole number above 0");
  if (file.rate !== undefined && !positive(file.rate)) out.push("rate: a number above 0");
  if (file.gain !== undefined && !num(file.gain)) out.push("gain: a number");
  return out;
}

const gameSounds: DomainHandler = {
  prepare(_name, value) {
    const problems = soundShapeProblems(value);
    return problems.length ? { error: joinErrors(problems) } : { text: JSON.stringify(value, null, 1) + "\n" };
  },
};

export const SOUND_HANDLERS = { "game-sounds": gameSounds };
