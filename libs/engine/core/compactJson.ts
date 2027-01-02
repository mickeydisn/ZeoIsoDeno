/** JSON a person can read and compare: what fits on a line stays on one line. Same value, same text. */
export function compactJson(value: unknown, width = 150): string {
  const inline = (v: unknown): string =>
    Array.isArray(v)
      ? `[${v.map(inline).join(", ")}]`
      : v && typeof v === "object"
      ? Object.keys(v).length ? `{ ${entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${inline(x)}`).join(", ")} }` : "{}"
      : JSON.stringify(v) ?? "null";
  const write = (v: unknown, pad: string, used: number): string => {
    const line = inline(v);
    if (!v || typeof v !== "object" || (pad && pad.length + used + line.length <= width)) return line;
    const inner = pad + "  ";
    const parts = Array.isArray(v)
      ? v.map((x) => inner + write(x, inner, 0))
      : entries(v).map(([k, x]) => `${inner}${JSON.stringify(k)}: ${write(x, inner, k.length + 4)}`);
    const [open, close] = Array.isArray(v) ? "[]" : "{}";
    return parts.length ? `${open}\n${parts.join(",\n")}\n${pad}${close}` : open + close;
  };
  return write(value, "", 0) + "\n";
}

const entries = (v: object): [string, unknown][] => Object.entries(v).filter(([, x]) => x !== undefined);
