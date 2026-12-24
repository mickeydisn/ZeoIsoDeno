/** The rules of a save's name, the same in the browser and in the project's files. Pure. */
export const NAME_MAX = 80;

/** Without control characters, ends and repeated spaces (two names that look the same are the same); "" when nothing is left. */
export const cleanName = (name: unknown): string =>
  // deno-lint-ignore no-control-regex
  typeof name === "string" ? name.replace(/[\s\u0000-\u001f\u007f]+/g, " ").trim().slice(0, NAME_MAX) : "";

export const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** The name, not one of `taken`: as it is, or with a number. */
export function freeName(taken: string[], name: string): string {
  const used = new Set(taken.map((t) => t.toLowerCase()));
  let free = name;
  for (let n = 2; used.has(free.toLowerCase()); n++) free = `${name.slice(0, NAME_MAX - 5)} ${n}`;
  return free;
}
