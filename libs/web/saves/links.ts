/** Which auto file of the project each running game of this browser goes to. */
export interface Link {
  id: string;
  /** Fingerprint of what the file was last given ("": it is not known to be there yet). */
  sent: string;
  /** Sent, the answer not heard yet. */
  pending?: string;
  /** Game time (s) of what was sent: a game gone back far is another one. */
  time?: number;
  /** The file was deleted: nothing is written again until the player asks. */
  off?: boolean;
}

export const LINKS_KEY = "zeoiso.saves.links";

export type LinkStore = Pick<Storage, "getItem" | "setItem">;

export function links(store: LinkStore) {
  const all = (): Record<string, Link> => {
    try {
      return JSON.parse(store.getItem(LINKS_KEY) ?? "{}");
    } catch {
      return {};
    }
  };
  const write = (next: Record<string, Link>) => {
    try {
      store.setItem(LINKS_KEY, JSON.stringify(next));
    } catch (e) {
      console.warn("Saves: the link to the file could not be noted", e);
    }
  };
  return {
    all,
    get: (key: string): Link | undefined => all()[key],
    set: (key: string, link: Link) => write({ ...all(), [key]: link }),
    drop(key: string): void {
      const { [key]: _, ...rest } = all();
      write(rest);
    },
    /** The file is gone: every browser save that went to it stops. */
    off(id: string): void {
      write(Object.fromEntries(Object.entries(all()).map(([k, l]) => [k, l.id === id ? { ...l, off: true } : l])));
    },
  };
}

export type Links = ReturnType<typeof links>;
