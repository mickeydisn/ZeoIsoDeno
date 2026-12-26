/**
 * Every text the player can read: French, short, without emoji nor English word. The rules of the ten ages as the game
 * loads them, the page, and the words written in the code of every module the page brings (shared ones too).
 */
import { assert, assertEquals } from "@std/assert";
import { ACTION_REGISTRY } from "@iso-game/protocol/index.ts";
import { effectName, fieldName } from "../web/js/menu/dialogs/potion/effectWords.ts";
import { ICON_NAMES } from "../web/js/ui/icons.ts";
import { rules } from "../../../libs/engine/game/tests/helpers.ts";

const ROOT = new URL("../../../", import.meta.url), WEB = new URL("../web/", import.meta.url);
/** The longest text (letters): three lines of a card; a line on a button or a name. */
const LONG = 260, NAME = 42;
const EMOJI = /\p{Emoji_Presentation}|\uFE0F/u;
/** Words that are English and never French. */
const ENGLISH = /\b(the|and|with|your|you|click|save|cancel|loading|failed|error|close|open|missing|from|this|that|not|please|press|build|building|house|wood|stone|settings|delete|edit|start|game|world|unknown|water|road|gate|wall|tower|storage|small|large|level|speed|power|remove|upgrade|new|old|when|where|must|should|have|has|are|was|will|can|cannot|found)\b/i;
/** The same letters, but French here. */
const ALSO_FRENCH = /\b(large)\b/gi;

const wrong = (text: string, long: number): string[] => {
  const words = text.replace(/\{\w+\}/g, "").replace(ALSO_FRENCH, ""), out: string[] = [];
  if (EMOJI.test(text)) out.push("emoji");
  if (ENGLISH.test(words)) out.push(`English "${words.match(ENGLISH)![0]}"`);
  if (text.length > long) out.push(`${text.length} letters`);
  return out;
};

/** The strings of a source, without the comments, what goes to the console and the errors thrown (for a developer). */
function strings(source: string): string[] {
  const out: string[] = [];
  let i = 0, before = "";
  const skip = () => /(?:console\.\w+|new \w*Error|import|from|querySelector(?:All)?|closest|matches|bad)\s*(?:<[^>]*>)?\(?\s*$/.test(before);
  const string = (end: string): void => {
    const hide = skip();
    let text = "";
    for (i++; i < source.length && source[i] !== end; i++) {
      if (source[i] === "\\") text += source[++i] === "u" ? "\\u" : source[i] === "n" ? "\n" : source[i];
      else if (end === "`" && source[i] === "$" && source[i + 1] === "{") {
        text += "…";
        i += 2;
        code("}");
      } else text += source[i];
    }
    if (!hide) out.push(text);
    before = " ";
  };
  /** Code up to the bracket that closes it; a string in it is a text of its own. */
  const code = (end: string): void => {
    for (let deep = 0; i < source.length; i++) {
      const c = source[i];
      if (c === "/" && source[i + 1] === "/") i = (source.indexOf("\n", i) + 1 || source.length) - 1;
      else if (c === "/" && source[i + 1] === "*") i = source.indexOf("*/", i) + 1;
      else if (c === "/" && /[(,=:[!&|?{;\n]\s*$|return\s*$|^\s*$/.test(before)) {
        for (let set = false; ++i < source.length && (set || source[i] !== "/");) source[i] === "\\" ? i++ : set = source[i] === "[" || set && source[i] !== "]";
        before = " ";
      } else if (c === '"' || c === "'" || c === "`") string(c);
      else {
        if (end && c === "{") deep++;
        if (c === end && !deep--) return;
        before = (before + c).slice(-60);
      }
    }
  };
  code("");
  return out;
}

/** Words for the player: at least two of them, or one with an accent; not a style, a selector, a path or a drawing. */
const spoken = (t: string): boolean => {
  const s = t.trim();
  if (!/\p{L}{2}/u.test(s) || /^(i2|jeu|dk|mp|zm)-|[{};=<>#@]|\w_\w|\bpx\b|^\.|\/\w+\/|\.\w+[ .:]|https?:|\w+\(|^M ?[\d-]|--|^[a-z]+(-[a-z]+)+/.test(s)) return false;
  if (/^[a-z][\w-]*(\s+[a-z\d][\w-]*)*$/.test(s) && !/[éèêàùçôîûœ]/.test(s)) return /\s/.test(s) && FRENCH.test(s);
  return /\s/.test(s) || /[éèêàùçôîûœ]/i.test(s) || /^[A-Z][a-z]{2,}$/.test(s);
};
const FRENCH = /\b(le|la|les|un|une|des|du|de|et|ou|à|au|en|pas|ton|ta|tes|est|pour|sur|dans|par)\b/;

/** Where the words for the player are: the shared interface and this app (the engine, the sounds and the ids of the tabs speak to a developer). */
const SPEAKS = /^(libs\/web\/gameUi\/(?!sound\/)|apps\/game-iso2\/web\/js\/(?!menu\/head\/state\.ts))/;
/** Shared windows that keep an emoji for the 3D page: `IsoWindows` takes it off when it shows them. */
const STRIPPED = new Set(["libs/web/gameUi/build/sendPeople.ts"]);

/** Every module the two pages (the game, the create mode) bring, by their relative imports and their aliases. */
function modules(): Map<string, string> {
  const alias = JSON.parse(Deno.readTextFileSync(new URL("deno.json", ROOT))).imports as Record<string, string>, found = new Map<string, string>();
  const add = (url: URL) => {
    if (found.has(url.href)) return;
    const source = Deno.readTextFileSync(url);
    found.set(url.href, source);
    for (const [, to] of source.matchAll(/(?:from\s+|import\s*\(?\s*|new URL\(\s*)"([^"]+\.ts)"/g)) {
      const base = Object.keys(alias).filter((a) => to.startsWith(a)).sort((a, b) => b.length - a.length)[0];
      if (to.startsWith(".")) add(new URL(to, url));
      else if (base && alias[base].startsWith(".")) add(new URL(alias[base] + to.slice(base.length), ROOT));
    }
  };
  add(new URL("js/play/main.ts", WEB));
  add(new URL("js/main.ts", WEB));
  return found;
}

Deno.test("texts: the reader of sources finds what is said, not the rest", () => {
  const source = 'const a = "Poser ici"; // "the comment"\nconsole.warn("the console"); f(`Il manque ${n ? "du bois" : x} ici`, /"[^"]+/); e.querySelector("the one");';
  assertEquals(strings(source).filter(spoken), ["Poser ici", "du bois", "Il manque … ici"]);
  assertEquals(["i2-btn small", "a.b > c", "M 0 1", "Fermer", "Trop loin"].filter(spoken), ["Fermer", "Trop loin"]);
});

Deno.test("texts: the rules of the ten ages", () => {
  const bad: string[] = [], say = (where: string, text: string | undefined, long: number) => text && bad.push(...wrong(text, long).map((w) => `${where}: ${w} · ${text}`));
  for (const [k, t] of Object.entries(rules.texts)) say(`texts.${k}`, t, LONG);
  for (const kind of ["items", "recipes", "builds", "ages", "unlocks", "orders", "objectives", "parts", "relics", "neighbours", "links", "biomes", "planets", "skills", "levels"] as const) {
    for (const x of (rules[kind] ?? []) as { id?: string; name?: string; title?: string; text?: string; description?: string }[]) {
      say(`${kind} ${x.id} name`, x.name ?? x.title, NAME);
      say(`${kind} ${x.id} text`, x.text ?? x.description, LONG);
    }
  }
  assertEquals(bad, []);
});

Deno.test("texts: what the code and the page say", () => {
  const all = modules(), bad: string[] = [];
  assert(all.size > 150, `only ${all.size} modules read`);
  let said = 0;
  for (const [url, source] of all) {
    const file = url.slice(ROOT.href.length);
    if (!SPEAKS.test(file)) continue;
    for (const text of strings(source).filter(spoken)) {
      said++;
      bad.push(...wrong(text, LONG).filter((w) => w !== "emoji" || !STRIPPED.has(file)).map((w) => `${file}: ${w} · ${text}`));
    }
  }
  assert(said > 600, `only ${said} texts read`);
  for (const name of ["index.html", "create.html"]) {
    const page = Deno.readTextFileSync(new URL(name, WEB)).replace(/<(script|style)[\s\S]*?<\/\1>|<!--[\s\S]*?-->/g, "");
    for (const [, text] of page.matchAll(/>([^<>]+)</g)) bad.push(...wrong(text.trim(), LONG).map((w) => `${name}: ${w} · ${text.trim()}`));
  }
  assertEquals(bad, []);
});

Deno.test("texts: every effect of a potion and every setting has its French name", () => {
  const bad: string[] = [];
  for (const a of ACTION_REGISTRY.filter((a) => a.meta)) {
    for (const [key, name, none] of [[a.key, effectName(a.key), "Effet"], ...a.meta!.fields.map((f) => [f.key, fieldName(f.key), "Réglage"])]) {
      if (name === none) bad.push(`${key}: no name`);
      bad.push(...wrong(name, NAME).map((w) => `${key}: ${w}`));
    }
  }
  assertEquals(bad, []);
});

/** The menus, the HUD and the UI, all their files: the texts test above does not reach every one of them (the trial and the create mode). */
const MENU_DIRS = ["js/menu/", "js/hud/", "js/ui/"];

function* sources(dir: URL): Generator<URL> {
  for (const e of Deno.readDirSync(dir)) {
    if (e.isDirectory) yield* sources(new URL(`${e.name}/`, dir));
    else if (e.name.endsWith(".ts")) yield new URL(e.name, dir);
  }
}

/** What a menu source says wrong without comments: an emoji (even alone), an icon font, an icon that is not drawn. */
function drawnWrong(text: string, known: ReadonlySet<string>): string[] {
  const code = text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ""), out: string[] = [];
  if (/\p{Emoji_Presentation}/u.test(code)) out.push("emoji");
  if (/fa-(solid|regular)/.test(code)) out.push("icon font");
  for (const m of code.matchAll(/svg: "([^"]+)"/g)) if (!known.has(m[1])) out.push(`no icon ${m[1]}`);
  return out;
}

Deno.test("menus: no emoji and no icon font, only the drawn icons, in every file of the menus, HUD and UI", () => {
  const known = new Set<string>(ICON_NAMES), bad: string[] = [];
  for (const dir of MENU_DIRS) {
    for (const file of sources(new URL(dir, WEB))) {
      const name = file.pathname.slice(WEB.pathname.length);
      bad.push(...drawnWrong(Deno.readTextFileSync(file), known).map((w) => `${name}: ${w}`));
    }
  }
  assertEquals(bad, []);
});
