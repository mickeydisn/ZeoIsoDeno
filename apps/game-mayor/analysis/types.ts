/** What the app "Parties et maire" shows and writes in its report. Types only. */

export type Severity = "erreur" | "alerte" | "info";
export type EntryKind = "probleme" | "construction" | "age" | "habitant" | "production";

export interface Problem {
  severity: Severity;
  /** The game's code (why.code), or one of the app. */
  code: string;
  text: string;
  count: number;
}

export interface JournalEntry {
  kind: EntryKind;
  severity: Severity;
  /** Game seconds, and the day it falls on (from 1). */
  t: number;
  day: number;
  text: string;
}

export interface GameView {
  file: string;
  name: string;
  land: string;
  age: number;
  day: number;
  minutes: number;
  difficulty: string;
  people: { total: number; working: number; jobless: number; hungry: number; homeless: number };
  needs: { food: number; sleep: number; warmth: number };
  buildings: number;
  researches: number;
  goalsDone: number;
  stocks: { item: string; name: string; n: number }[];
  problems: Problem[];
  journal: JournalEntry[];
  /** What the reading of the save had to repair. */
  repairs: string[];
}

/** What the mayor says after it was put before a copy of a game (tools/observe.ts). */
export interface Observation {
  file: string;
  at: string;
  /** Minutes of game it played on the copy. */
  minutes: number;
  result: string;
  lack: string;
  wishes: { topic: string; why: string; item?: string; worth: number }[];
  choices: { at: number; why: string; what: string; worth: number; done: boolean; because?: string; lack?: string; over?: { why: string; what?: string; rank: number }[] }[];
  orders: { t: number; text: string }[];
  refusals: { text: string; n: number }[];
  /** The kinds of wishes that took long to think of, in real seconds. */
  thinking?: { who: string; seconds: number }[];
  unsure: string[];
  needs: string[];
  outlook: null | {
    best: number;
    minutes: number;
    path: string[];
    links: { item: string; need: number; have: number; minutes: number; cause: string; by?: string }[];
  };
  before: Record<string, number>;
  after: Record<string, number>;
}

export interface RunInfo {
  id: string;
  kind: string;
  title: string;
  /** The save it was run on, "" for none. */
  save: string;
  command: string;
  started: string;
  seconds: number;
  status: "en cours" | "ok" | "à regarder" | "erreur" | "arrêté";
  tail: string[];
}
