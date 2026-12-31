/**
 * The tests of the app: a fixed list of commands, one at a time, in a process of their own, with their output kept in
 * agent-tools/maire-equilibre/parties/runs/. Nothing from outside goes into a command but a listed save and a number of a list.
 */
import type { RunInfo } from "../analysis/types.ts";
import { checkpointFrom, readSaveFile, ROOT } from "./saves.ts";

export const OUT = `${ROOT}agent-tools/maire-equilibre/parties`;
const RUNS = `${OUT}/runs`;
const DENO = ["run", "-A", "--no-lock", "--no-check"];
const SIM = "agent-tools/maire-equilibre";

export interface Kind {
  title: string;
  text: string;
  needsSave: boolean;
  /** The numbers offered, and what they count. */
  amounts?: number[];
  unit?: string;
  /** What an exit code 1 means when it is not a crash. */
  verdict?: boolean;
}

export const KINDS: Record<string, Kind> = {
  observe: { title: "Observer le maire", text: "Le maire réfléchit une fois sur une copie et dit ce qu'il sait, veut et fait (quelques secondes à 3 minutes selon la ville).", needsSave: true },
  play: { title: "Continuer la partie avec le maire", text: "Le maire joue la suite sur une copie ; on voit ce qui a changé. Très lent sur une grande ville.", needsSave: true, amounts: [1, 5, 20], unit: "min de jeu" },
  council: { title: "Continuer la partie et écouter les habitants", text: "La suite jouée jour après jour, avec le rapport de chaque habitant (long).", needsSave: true, amounts: [1, 3], unit: "jour(s)" },
  fresh: { title: "Nouvelle partie de quelques jours", text: "Une partie neuve du maire, avec le rapport des habitants.", needsSave: false, amounts: [1, 3, 5], unit: "jour(s)" },
  whole: { title: "Partie entière", text: "Une partie neuve jouée jusqu'à la fin de l'âge choisi (très long : âge 6, des dizaines de minutes).", needsSave: false, amounts: [1, 2, 3, 6], unit: "âge(s)" },
  moments: { title: "Le maire devant les 13 villes gardées", text: "Vérifie qu'il joue comme avant (environ 1 minute).", needsSave: false, verdict: true },
  rules: { title: "Analyse des règles", text: "Cherche les chaînes cassées et les buts impossibles (quelques secondes).", needsSave: false, verdict: true },
};

/** The arguments of deno for a run, and the environment it needs. Writes only in `dir`. */
export async function commandOf(kind: string, save: string, amount: number, dir: string): Promise<{ args: string[]; env?: Record<string, string> }> {
  const k = KINDS[kind];
  if (!k) throw new Error("test inconnu");
  if (k.amounts && !k.amounts.includes(amount)) throw new Error("quantité non proposée");
  const read = k.needsSave ? await readSaveFile(save) : null, rel = dir.replace(ROOT, "");
  switch (kind) {
    case "observe":
      return { args: [...DENO, "apps/game-mayor/tools/observe.ts", save, `--out=${rel}/observation.json`] };
    case "play":
      return { args: [...DENO, "apps/game-mayor/tools/observe.ts", save, `--minutes=${amount}`, `--out=${rel}/observation.json`] };
    case "council": {
      const day = read!.state.time / 60;
      const { playRules } = await import("../../../libs/server/play/playRules.ts");
      const to = Math.floor(day / (await playRules()).settings.dayMinutes) + amount;
      await Deno.writeTextFile(`${dir}/from.json`, JSON.stringify(checkpointFrom(read!)));
      return { args: [...DENO, `${SIM}/council.ts`, `${rel}/conseil`, `--from=${rel}/from.json`, `--to=${to}`, `--land=${read!.land}`, "--last=9", "--real=40"] };
    }
    case "fresh":
      return { args: [...DENO, `${SIM}/council.ts`, `${rel}/conseil`, `--to=${amount}`, "--last=9", "--real=40"] };
    case "whole":
      return { args: [...DENO, `${SIM}/whole_game.ts`, "iso", String(amount)], env: { GAME_FILE: `${dir}/game.json` } };
    case "moments":
      return { args: ["run", "-A", "--no-check", `${SIM}/moments.ts`, "--jobs=3"] };
    default:
      return { args: ["run", "--no-lock", "--allow-read", "agent-tools/maire-equilibre/analyze.ts"] };
  }
}

/** The lines of the rules analysis (in English, with ids) in short French for the screen; log.txt keeps them as written. */
async function frenchRules(lines: string[]): Promise<string[]> {
  const { playRules } = await import("../../../libs/server/play/playRules.ts");
  const texts = new Map((await playRules()).objectives.map((o) => [o.id, o.text ?? o.id]));
  const goal = (id: string) => {
    const text = texts.get(id) ?? id;
    return `« ${text.length > 60 ? `${text.slice(0, 60)}…` : text} »`;
  };
  return lines.map((line) =>
    line
      .replace(/^warning goal_age_order .*?objective "([^"]+)".*needs age (\d+) but holds back "([^"]+)", which needs age (\d+) only$/, (_, a, x, b, y) => `À voir : un objectif d'âge ${x} ${goal(a)} retarde le suivant, d'âge ${y} ${goal(b)}.`)
      .replace(/^warning tutorial_order .*?follow "([^"]+)" in the chain$/, (_, id) => `À voir : une étape du tutoriel arrive trop tard, celle de l'objectif ${goal(id)}.`)
      .replace(/^items=.*?errors=(\d+) +warnings=(\d+).*$/, "Bilan : $1 erreur(s), $2 avertissement(s).")
  );
}

let current: { info: RunInfo; child: Deno.ChildProcess; stopped: boolean; done: Promise<void> } | null = null;
const save = (info: RunInfo) => Deno.writeTextFile(`${RUNS}/${info.id}/run.json`, JSON.stringify(info, null, 1));

export const running = (): RunInfo | null => current?.info ?? null;

export async function start(kind: string, file: string, amount: number): Promise<RunInfo> {
  if (current) throw new Error("un test tourne déjà");
  const id = `${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}-${kind}`, dir = `${RUNS}/${id}`, k = KINDS[kind];
  if (!k) throw new Error("test inconnu");
  await Deno.mkdir(dir, { recursive: true });
  const { args, env } = await commandOf(kind, file, amount, dir);
  if (current) throw new Error("un test tourne déjà");
  const child = new Deno.Command("nice", { args: ["-n", "15", Deno.execPath(), ...args], cwd: ROOT, env, stdout: "piped", stderr: "piped" }).spawn();
  const info: RunInfo = {
    id, kind, title: k.title + (k.amounts ? ` (${amount} ${k.unit})` : ""), save: k.needsSave ? file : "",
    command: `${env ? "GAME_FILE=/tmp/partie-maire.json " : ""}deno ${args.join(" ")}`, started: new Date().toISOString(), seconds: 0, status: "en cours", tail: [],
  };
  const began = Date.now(), run = { info, child, stopped: false, done: Promise.resolve() };
  current = run;
  const log = await Deno.open(`${dir}/log.txt`, { create: true, write: true, truncate: true });
  const writer = log.writable.getWriter();
  const read = async (stream: ReadableStream<Uint8Array>) => {
    let rest = "";
    const decoder = new TextDecoder();
    for await (const chunk of stream) {
      const lines = (rest + decoder.decode(chunk, { stream: true })).split("\n");
      rest = lines.pop()!;
      await writer.write(new TextEncoder().encode(lines.map((l) => `${l}\n`).join("")));
      info.tail = [...info.tail, ...lines.map((l) => l.slice(0, 300))].slice(-60);
    }
    if (rest) info.tail.push(rest.slice(0, 300));
  };
  const clock = setInterval(() => info.seconds = Math.round((Date.now() - began) / 1000), 1000);
  run.done = Promise.all([read(child.stdout), read(child.stderr), child.status]).then(async ([, , status]) => {
    clearInterval(clock);
    info.seconds = Math.round((Date.now() - began) / 1000);
    info.status = run.stopped ? "arrêté" : status.success ? "ok" : status.code === 1 && k.verdict ? "à regarder" : "erreur";
    await writer.close();
    if (kind === "rules") info.tail = await frenchRules(info.tail).catch(() => info.tail);
    await save(info);
    current = null;
  });
  return info;
}

/** The processes started by `pid`, and those they started in turn. */
async function descendants(pid: number): Promise<number[]> {
  const { stdout } = await new Deno.Command("pgrep", { args: ["-P", String(pid)] }).output();
  const sons = new TextDecoder().decode(stdout).split("\n").filter(Boolean).map(Number);
  return [...sons, ...(await Promise.all(sons.map(descendants))).flat()];
}

/** Stops the run in hand and its whole process tree, nothing else. */
export async function stop(): Promise<void> {
  if (!current) return;
  current.stopped = true;
  const { child, done } = current;
  for (const pid of [...await descendants(child.pid), child.pid]) {
    try {
      Deno.kill(pid, "SIGTERM");
    } catch {
      // it has just ended
    }
  }
  await done;
}

/** The runs kept, the latest first. */
export async function history(): Promise<RunInfo[]> {
  const out: RunInfo[] = [];
  try {
    for await (const e of Deno.readDir(RUNS)) {
      if (!e.isDirectory) continue;
      try {
        out.push(JSON.parse(await Deno.readTextFile(`${RUNS}/${e.name}/run.json`)));
      } catch {
        // cut before its end: nothing to tell
      }
    }
  } catch (e) {
    if (!(e instanceof Deno.errors.NotFound)) throw e;
  }
  return out.sort((a, b) => b.started.localeCompare(a.started));
}
