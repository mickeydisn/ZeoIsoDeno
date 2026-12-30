/**
 * How the store checks the look of the Voxel Sprite Rigger (iso-config/3d-rig/appearance.json,
 * the AppearanceConfig of libs/3d/character/types.ts). Every key is optional: the app merges its defaults.
 */
import { isObject } from "@iso-engine/core/json.ts";
import { joinErrors, jsonText } from "../config/handler.ts";
import type { DomainHandler } from "../config/store.ts";

const HEX = /^#[0-9a-f]{6}$/i;
const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);
const KEYS = ["background", "exportBackground", "fov", "light", "fx", "species", "palette", "parts", "styles", "round", "_ids"];

export function rigProblems(value: unknown): string[] {
  if (!isObject(value)) return ["not a JSON object"];
  const v = value as Record<string, unknown>, out: string[] = [];
  for (const k of Object.keys(v)) if (!KEYS.includes(k)) out.push(`unknown key "${k}"`);
  for (const k of ["background", "exportBackground"]) {
    if (v[k] !== undefined && v[k] !== null && typeof v[k] !== "string") out.push(`${k}: a colour or null`);
  }
  if (v.fov !== undefined && !(num(v.fov) && (v.fov as number) > 0 && (v.fov as number) < 180)) out.push("fov: 0 to 180 degrees");
  if (v.round !== undefined && !num(v.round)) out.push("round: a number");
  if (v.species !== undefined && (typeof v.species !== "string" || !v.species)) out.push("species: a name");
  for (const k of ["light", "fx", "palette", "parts", "styles"]) {
    if (v[k] !== undefined && !isObject(v[k])) out.push(`${k}: an object`);
  }
  const light = (isObject(v.light) ? v.light : {}) as Record<string, unknown>;
  for (const k of ["sky", "ground", "sun"]) {
    if (light[k] !== undefined && !HEX.test(String(light[k]))) out.push(`light.${k}: a colour #rrggbb`);
  }
  for (const k of ["skyIntensity", "sunIntensity"]) {
    if (light[k] !== undefined && !num(light[k])) out.push(`light.${k}: a number`);
  }
  const at = light.sunPosition;
  if (at !== undefined && !(Array.isArray(at) && at.length === 3 && at.every(num))) out.push("light.sunPosition: three numbers");
  for (const [role, colour] of Object.entries(isObject(v.palette) ? v.palette as Record<string, unknown> : {})) {
    if (!HEX.test(String(colour))) out.push(`palette.${role}: a colour #rrggbb`);
  }
  return out;
}

const rig: DomainHandler = {
  prepare(_name, value) {
    const problems = rigProblems(value);
    return problems.length ? { error: joinErrors(problems) } : { text: jsonText(value) };
  },
};

export const RIG_HANDLERS = { "3d-rig": rig };
