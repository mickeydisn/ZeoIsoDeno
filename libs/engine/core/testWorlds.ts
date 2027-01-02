/** What the server lists of the test worlds (libs/server/play/testWorlds.ts) and the pages show (libs/web/testWorlds.ts). */

export interface WorldRow {
  /** <round>/<land>/<moment> */
  id: string;
  age: number;
  day: number;
  people: number;
  /** When the file was written (ms). */
  date: number;
  kilobytes: number;
}

export interface LandWorlds {
  round: string;
  commit: string;
  land: string;
  /** Null: the latest file cannot be read (it is being written). */
  latest: WorldRow | null;
  /** All the moments kept, the latest first. */
  moments: { id: string; label: string }[];
}
