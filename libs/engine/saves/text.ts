/** The text of a save file, made for Git: short values on one line, long ones broken, LF. Pure. */
const WIDTH = 120;

export function prettyJson(value: unknown, indent = ""): string {
  const line = JSON.stringify(value);
  if (line === undefined) return "null";
  if (value === null || typeof value !== "object" || indent.length + line.length <= WIDTH) return line;
  const inner = `${indent} `;
  const body = Array.isArray(value)
    ? value.map((v) => inner + prettyJson(v, inner))
    : Object.entries(value).filter(([, v]) => v !== undefined).map(([k, v]) => `${inner}${JSON.stringify(k)}: ${prettyJson(v, inner)}`);
  const [open, close] = Array.isArray(value) ? ["[", "]"] : ["{", "}"];
  return `${open}\n${body.join(",\n")}\n${indent}${close}`;
}
