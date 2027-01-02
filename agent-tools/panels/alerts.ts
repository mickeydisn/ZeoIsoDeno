/**
 * Alerts read in the code, only those that can be trusted: catalog against code, long files, style outside the theme,
 * controls made without the kit, the same lines twice. Command: imported by run.ts.
 */
import { APART, type Code, KIT, type PanelCode } from "./code.ts";
import type { Panel } from "./catalog.ts";

export interface Alert {
  kind: string;
  text: string;
  /** The panel it belongs to; none: said for the whole interface. */
  panel?: string;
}
export const KINDS: Record<string, string> = {
  "absent-catalogue": "Trouvé dans le code, absent du catalogue",
  "fichier-manquant": "Entrée du catalogue sans fichier",
  "sans-panneau": "Fichier d'interface rattaché à aucun panneau",
  "ouverture": "Panneau qui ne s'ouvre pas",
  "console": "Erreur dans la console",
  "texte": "Texte coupé ou qui déborde",
  "theme": "Couleur ou taille hors de theme.css",
  "kit": "Commande faite sans le kit",
  "long": "Fichier de plus de 400 lignes",
  "double": "Même code à deux endroits",
};
export const LONG = 400;
const TWICE = 8;

/** What the code says exists: windows, tabs, blocks of the column, pages of the menu. */
export function discover(code: Code): { keys: Map<string, string>; tabs: Map<string, string> } {
  const keys = new Map<string, string>(), tabs = new Map<string, string>();
  for (const { path, text } of code.ui.values()) {
    const add = (re: RegExp, kind: string, into = keys) => {
      for (const m of text.matchAll(re)) if (m[1]) into.set(kind ? `${kind}:${m[1]}` : m[1], path);
    };
    if (path.includes("web/js/ui/")) {
      add(/frames\.open\("(\w+)"/g, "frame");
      add(/^const ID = "(\w+)"/gm, "frame");
      add(/\bsuper\("(\w+)"\)/g, "block");
    }
    if (/: WindowDef\b|satisfies WindowDef/.test(text)) add(/^ {2,4}id: "(\w+)",$/gm, "window");
    if (path.endsWith("ui/shell/tabs.ts")) add(/\{ id: "(\w+)", label:/g, "tab");
    // a tab of a window: an id, a label and a body; the pages of the bag say their type instead
    if (/web\/js\/ui\/(dialogs|town)\//.test(path)) {
      add(/\bid: "([a-z]+)", label: [^\n]*?\bbody: /g, "", tabs);
      add(/\{ id: "([a-z]+)" as Page, label:/g, "", tabs);
    }
    if (path.endsWith("menus/context.ts")) {
      for (const m of text.match(/type Modal = ([^;]+);/)?.[1].matchAll(/"(\w+)"/g) ?? []) if (m[1] !== "page") keys.set(`modal:${m[1]}`, path);
    }
  }
  return { keys, tabs };
}

export function staticAlerts(code: Code, panels: Panel[], per: Map<string, PanelCode>, tabText: Record<string, string>): Alert[] {
  const out: Alert[] = [], covered = new Set(panels.flatMap((p) => p.covers)), found = discover(code);
  for (const [key, file] of found.keys) if (!covered.has(key)) out.push({ kind: "absent-catalogue", text: `${key} (${file})` });
  for (const [id, file] of found.tabs) if (!tabText[id]) out.push({ kind: "absent-catalogue", text: `onglet « ${id} » sans description (${file})` });
  for (const p of panels) for (const f of p.files) if (!code.ui.has(f)) out.push({ kind: "fichier-manquant", panel: p.id, text: f });

  const owner = new Map<string, string[]>();
  for (const [id, c] of per) for (const f of c.files) owner.set(f, [...(owner.get(f) ?? []), id]);
  const used = new Map<string, number>();
  for (const s of code.ui.values()) for (const to of s.imports) used.set(to, (used.get(to) ?? 0) + 1);
  // a file that makes elements, belongs to no panel and is not a piece several files share
  for (const s of code.ui.values()) {
    if (owner.has(s.path) || s.path.startsWith(KIT) || APART.test(s.path) || !/\bh\("/.test(s.text)) continue;
    if ((used.get(s.path) ?? 0) < 2) out.push({ kind: "sans-panneau", text: `${s.path} (${s.lines} lignes)` });
  }

  // a file several panels share is said for none of them
  const at = (file: string) => owner.get(file)?.length === 1 ? owner.get(file)![0] : undefined;
  for (const s of code.ui.values()) {
    if (APART.test(s.path)) continue;
    if (s.lines > LONG) out.push({ kind: "long", panel: at(s.path), text: `${s.path} : ${s.lines} lignes` });
    if (s.path.startsWith(KIT)) continue;
    const bare = [...s.text.matchAll(/\bh\("(button|input|select)"/g)].map((m) => m[1]);
    if (bare.length) out.push({ kind: "kit", panel: at(s.path), text: `${s.path} : ${bare.length} × h("${[...new Set(bare)].join('", "')}") fait à la main` });
    const inline = s.text.split("\n").filter((l) => /(\.style\.|style: ?["`{]).*(#[0-9a-f]{3,8}\b|rgba?\()/i.test(l)).length;
    if (inline) out.push({ kind: "theme", panel: at(s.path), text: `${s.path} : ${inline} couleur(s) écrite(s) dans le script` });
  }
  for (const [file, text] of code.css) {
    if (file.endsWith("kit/theme.css") || file.endsWith("kit/theme-pages.css")) continue;
    const bare = text.replace(/\/\*[\s\S]*?\*\//g, "");
    const colours = bare.match(/:[^;{}]*(#[0-9a-fA-F]{3,8}\b|\brgba?\(\s*\d)/g)?.length ?? 0, fonts = bare.match(/font-size:\s*[\d.]+(px|rem|em)/g)?.length ?? 0;
    if (colours + fonts) out.push({ kind: "theme", text: `${file} : ${colours} couleur(s), ${fonts} taille(s) de texte hors thème` });
  }
  out.push(...doubles(code).map((d) => ({ ...d, panel: at(d.file) })));
  return out;
}

/** Runs of `TWICE` meaningful lines found in two files. */
export function doubles(code: Code): (Alert & { file: string })[] {
  const seen = new Map<string, { file: string; line: number }>(), pairs = new Map<string, { n: number; a: string; b: string; file: string }>();
  for (const s of code.ui.values()) {
    if (APART.test(s.path)) continue;
    const rows = s.text.split("\n").map((l, i) => ({ t: l.trim(), i: i + 1 })).filter((r) => r.t.length > 3 && !/^(import|export \{|\/\/|\/?\*|[})\]]+[;,]?$)/.test(r.t));
    for (let k = 0; k + TWICE <= rows.length; k++) {
      const key = rows.slice(k, k + TWICE).map((r) => r.t).join("\n"), first = seen.get(key);
      if (!first) seen.set(key, { file: s.path, line: rows[k].i });
      else if (first.file !== s.path) {
        const id = `${first.file}|${s.path}`, pair = pairs.get(id) ?? { n: 0, a: `${first.file}:${first.line}`, b: `${s.path}:${rows[k].i}`, file: s.path };
        pair.n++;
        pairs.set(id, pair);
      }
    }
  }
  return [...pairs.values()].map((p) => ({ kind: "double", file: p.file, text: `environ ${p.n + TWICE - 1} lignes communes : ${p.a} et ${p.b}` }));
}
