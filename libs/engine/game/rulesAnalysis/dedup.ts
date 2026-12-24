/** One broken thing, one line: the reader of the rules (rules.ts, phases.ts) and the checks here overlap. */
import { isObject } from "../../core/json.ts";
import type { Issue, Rules } from "./types.ts";

/** A message of the reader, without the phase it was found in and without the places in the lists. */
const plain = (i: Issue) => (i.code === "phase_check" ? i.message.replace(/^[\w-]+: /, "") : i.message).replace(/\[\d+\]/g, "[]");

/** The thing a problem of the reader is about, when one of our checks says the same. */
function subject(message: string): string[] | null {
  const m = /^item ([\w-]+): is needed but nothing that comes back/.exec(message) ??
    /^unlock ([\w-]+): asks for "([\w-]+)"/.exec(message) ??
    /^unlock ([\w-]+): needs itself/.exec(message) ??
    /^part [\w-]+: nothing makes "([\w-]+)"/.exec(message) ??
    /^launch\.needs: "([\w-]+)" has no source/.exec(message);
  return m ? m.slice(1) : null;
}

/** A chain the reader finds broken only because it dropped one of its objectives, which it has already said. */
function brokenByDrop(message: string, kept: Set<string>, written: { id?: string; line?: string }[]): boolean {
  const next = /^objective [\w-]+: next "([\w-]+)" does not exist/.exec(message)?.[1];
  if (next) return written.some((o) => o.id === next) && !kept.has(next);
  const line = /^objectives line "(\w+)": needs exactly one/.exec(message)?.[1];
  return !!line && written.some((o) => o.line === line && !kept.has(o.id!));
}

export function onlyOnce(issues: Issue[], rules: Rules, raw: unknown): Issue[] {
  const written = isObject(raw) && Array.isArray(raw.objectives) ? raw.objectives as { id?: string; line?: string }[] : [];
  const kept = new Set(rules.objectives.map((o) => o.id));
  const read = (i: Issue) => i.code === "phase_check" || i.code === "rules_check" || i.code === "dangling_reference" || i.code === "duplicate_id";
  const told = new Set(issues.filter((i) => !read(i) && i.severity === "error").flatMap((i) => i.refs));
  const whole = new Set(issues.filter((i) => read(i) && i.code !== "phase_check").map(plain));
  const seen = new Set<string>();
  const kind = issues.filter((i) => {
    if (!read(i)) return true;
    const text = plain(i);
    if (brokenByDrop(text, kept, written)) return false;
    if (i.code === "phase_check" && whole.has(text)) return false;
    if (seen.has(text)) return false;
    seen.add(text);
    return !subject(text)?.some((id) => told.has(id));
  });
  // a tutorial step that names a thing already told as missing only follows from it
  const missing = new Set(kind.filter((i) => !i.causedBy && (i.code === "dangling_reference" || i.code === "never_producible")).flatMap((i) => i.refs));
  return kind.map((i) => i.code === "tutorial_dangling" && !i.causedBy && missing.has(i.refs[1]) ? { ...i, causedBy: [i.refs[1]] } : i);
}
