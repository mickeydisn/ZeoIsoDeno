/** How the store checks and formats the game rules. */
import { checkRules, formatRules } from "@iso-engine/game/rules.ts";
import { checkPhases, formatPhase, type PhaseFiles, phaseShape } from "@iso-engine/game/phases.ts";
import { isObject } from "@iso-engine/core/json.ts";
import { lostFields, plainProblem } from "../../engine/game/rules/problems.ts";
import { joinErrors } from "../config/handler.ts";
import { ConfigError, type DomainHandler } from "../config/store.ts";

const generic = (path: string) => path.replace(/\[\d+\]/g, "[]");

/** Every place the reader writes something, list indexes left out. */
function readPlaces(v: unknown, path = "", out = new Set<string>()): Set<string> {
  out.add(path);
  if (Array.isArray(v)) v.forEach((x) => readPlaces(x, `${path}[]`, out));
  else if (isObject(v)) { for (const [k, x] of Object.entries(v)) readPlaces(x, path ? `${path}.${k}` : k, out); }
  return out;
}

/** The names of the first rows these paths are in: `"A", "B" and 3 more`. */
function rowNames(paths: string[], value: Record<string, unknown>): string {
  const names = [...new Set(paths.flatMap((p) => {
    const m = p.match(/^(\w+)\[(\d+)\]/);
    const row = m ? (value[m[1]] as Record<string, unknown>[] | undefined)?.[Number(m[2])] : undefined;
    return row ? [`"${row.name ?? row.id}"`] : [];
  }))];
  return names.slice(0, 3).join(", ") + (names.length > 3 ? ` and ${names.length - 3} more` : "");
}

/**
 * The fields the reader leaves out. One it reads elsewhere at the same place is a value it could not take
 * (`errors`); one it never reads is only said (`warnings`): the file keeps it either way.
 */
function unread(value: Record<string, unknown>): { errors: string[]; warnings: string[] } {
  const kept = JSON.parse(formatRules(checkRules(value).rules));
  const read = readPlaces(kept), errors: string[] = [], never = new Map<string, string[]>();
  for (const path of lostFields(value, kept)) {
    const place = generic(path);
    if (read.has(place)) errors.push(path);
    else never.set(place, [...never.get(place) ?? [], path]);
  }
  const warnings = [...never].map(([place, paths]) => {
    const names = rowNames(paths, value);
    return `The game does not read "${place}" (${paths.length} place${paths.length > 1 ? "s" : ""}${names ? `: ${names}` : ""}). It is kept in the file.`;
  });
  return { errors, warnings };
}

/**
 * Refuses a set of ages that does not hold, in plain words; returns the warnings (fields the game does not read).
 * An age is always checked with the others.
 */
export function checkBeforeWrite(files: PhaseFiles): string[] {
  const { problems, phase, value } = checkPhases(files);
  if (problems.length) {
    const lines = problems.slice(0, 6).map((p) => plainProblem(p, value));
    const more = problems.length > 6 ? ` (and ${problems.length - 6} more)` : "";
    throw new ConfigError(400, `Save refused${phase ? ` (${phase})` : ""}. ${lines.join(" ")}${more}`);
  }
  const { errors, warnings } = unread(value);
  if (errors.length) {
    throw new ConfigError(
      400,
      `Save refused: the game cannot take these values (wrong kind or unknown word): ${errors.slice(0, 6).join(", ")}${errors.length > 6 ? "…" : ""}.`,
    );
  }
  return warnings;
}

/** The warnings of a set of ages; none when it does not hold (the check says that). */
export function rulesWarnings(files: Record<string, unknown>): string[] {
  if (!Object.values(files).every(isObject)) return [];
  try {
    return checkBeforeWrite(files as PhaseFiles);
  } catch {
    return [];
  }
}

/** Game rules, one file per phase: each one's shape, and all of them together (on every save and delete). */
const gameRules: DomainHandler = {
  prepare(_name, value) {
    const problems = phaseShape(value);
    return problems.length ? { error: joinErrors(problems) } : { text: formatPhase(value) };
  },
  checkSet(configs) {
    // not even an object: prepare says it
    if (!Object.values(configs).every(isObject)) return;
    try {
      checkBeforeWrite(configs as PhaseFiles);
    } catch (error) {
      if (error instanceof ConfigError) throw error;
      throw new ConfigError(400, `Save refused: ${(error as Error).message}`);
    }
  },
};

export const RULES_HANDLERS = { "game-rules": gameRules };
