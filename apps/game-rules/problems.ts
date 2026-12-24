/**
 * The problems of `checkRules` (written with a path like `builds[3].cost[0]`) said as plain sentences.
 * Pure: used by the page and by the server.
 *
 *   plainProblem("builds[3].cost[0]: unknown item \"ghost\"", doc)
 *   -> 'Building "Cueilleur de bois" (#4), cost line 1: the item "ghost" does not exist (see the list of items).'
 */

const SECTIONS: Record<string, string> = {
  items: "Item",
  recipes: "Recipe",
  harvest: "Harvest",
  builds: "Building",
  objectives: "Objective",
  unlocks: "Research",
  ages: "Age",
};

const PARTS: Record<string, string> = {
  in: "inputs",
  out: "output",
  at: "where it is made",
  extractor: "post",
  stack: "stack size",
  n: "count",
  perMin: "per minute",
  need: "plants needed",
  houses: "beds",
};

/** The "where" of a problem, in plain words. */
function where(path: string, doc: unknown): string {
  const m = path.match(/^(items|recipes|harvest|builds|objectives|unlocks|ages)\[(\d+)\](.*)$/);
  if (!m) {
    if (path.startsWith("phase ")) return `Age "${path.slice(6)}"`;
    if (path.startsWith("settings")) return `Setting "${path.replace(/^settings\.?/, "") || "settings"}"`;
    if (path.startsWith("texts.")) return `Text "${path.slice(6)}"`;
    return path;
  }
  const [, sec, idx, rest] = m;
  const row = (doc as Record<string, unknown[]> | undefined)?.[sec]?.[Number(idx)] as { name?: string; id?: string | number } | undefined;
  const label = row?.name ?? row?.id;
  let out = `${SECTIONS[sec]}${label ? ` "${label}"` : ""} (#${Number(idx) + 1})`;
  for (const part of rest.split(/(?=\.|\[)/).filter(Boolean)) {
    const i = part.match(/^\[(\d+)\]$/);
    out += i ? ` line ${Number(i[1]) + 1}` : `, ${PARTS[part.slice(1)] ?? part.slice(1)}`;
  }
  return out;
}

/** The "why": some sentences of checkRules are made plainer; the rest is kept as it is. */
function why(text: string): string {
  let m;
  if ((m = text.match(/^unknown item "(.*)"$/))) return `the item "${m[1]}" does not exist (see the list of items).`;
  if ((m = text.match(/^expected a number between (\S+) and (\S+), got (.*?); using .*$/))) return `a number between ${m[1]} and ${m[2]} is needed (found ${m[3]}).`;
  if (text === "missing") return "it is missing.";
  return text;
}

export function plainProblem(problem: string, doc?: unknown): string {
  const i = problem.indexOf(": ");
  if (i < 0) return problem;
  // "objective m_wood: next ...", "item wood: ...": the path is already a word
  return `${where(problem.slice(0, i), doc)}: ${why(problem.slice(i + 2))}`;
}

/**
 * The fields of `sent` missing from `kept` (the text the store will write). The store would silently drop a field
 * the code does not know: it is refused before.
 */
export function lostFields(sent: unknown, kept: unknown, path = ""): string[] {
  if (Array.isArray(sent)) {
    if (!Array.isArray(kept)) return [path || "(root)"];
    return sent.flatMap((v, i) => lostFields(v, kept[i], `${path}[${i}]`));
  }
  if (sent && typeof sent === "object") {
    if (!kept || typeof kept !== "object") return [path || "(root)"];
    const k = kept as Record<string, unknown>;
    return Object.entries(sent as Record<string, unknown>).flatMap(([key, v]) => {
      if (v === undefined) return [];
      const p = path ? `${path}.${key}` : key;
      return key in k ? lostFields(v, k[key], p) : [p];
    });
  }
  return [];
}
