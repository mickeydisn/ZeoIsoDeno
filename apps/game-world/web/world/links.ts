/** Where a thing is defined: the rules editor, the Asset Manager, the 3D models. Addresses only. */
import type { Link } from "./model.ts";

/** "<file>/<section>/<key>" of apps/game-rules, by "<section>/<key>". */
export type RuleFiles = ReadonlyMap<string, string>;

export function ruleFiles(files: Record<string, string>): RuleFiles {
  const out = new Map<string, string>();
  for (const [file, text] of Object.entries(files)) {
    const raw = JSON.parse(text) as Record<string, unknown>;
    for (const section of ["items", "builds", "harvest", "parts", "relics", "neighbours"]) {
      for (const e of (Array.isArray(raw[section]) ? raw[section] : []) as { id?: string; sheet?: string; label?: string }[]) {
        const id = e.id ?? (e.sheet ? `${e.sheet}/${e.label}` : "");
        if (id) out.set(`${section}/${id}`, file);
      }
    }
  }
  return out;
}

export function ruleLink(files: RuleFiles, section: string, id: string, label: string): Link[] {
  const file = files.get(`${section}/${id}`);
  return file ? [{ label, href: `/game-rules/#${file}/${section}/${encodeURIComponent(id)}` }] : [];
}

export function assetHref(sheets: ReadonlyMap<string, string>, label: string): string | null {
  const sheet = sheets.get(label);
  return sheet ? `/asset-manager/#${sheet}@${label}` : null;
}
