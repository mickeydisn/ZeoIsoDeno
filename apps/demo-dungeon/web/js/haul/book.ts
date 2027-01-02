/** What the workshops make, as the rules of the game say it, in the few words this page needs. Read by the server. */
export interface Recipe { id: string; name: string; in: { id: string; n: number }[]; out: { id: string; n: number }[]; seconds: number }
export interface Book {
  items: Record<string, { name: string; color: string;
    /** Its picture in the game, an address. */
    icon?: string }>;
  /** By the workshop of the rules, or `=` and the recipe for what is made by hand. */
  recipes: Record<string, Recipe>;
}

interface Raw {
  items?: { id: string; name?: string; color?: string }[];
  recipes?: { id: string; name: string; in: Recipe["in"]; out: { id: string; n: number }; seconds: number }[];
  builds?: { id: string; name?: string; workshop?: Omit<Recipe, "id" | "name"> }[];
}
/** The rules files of all ages, one after the other: what a later one says anew wins. */
export function bookOf(files: Raw[]): Book {
  const book: Book = { items: {}, recipes: {} };
  for (const { items = [], recipes = [], builds = [] } of files) {
    for (const i of items) book.items[i.id] = { name: i.name ?? book.items[i.id]?.name ?? i.id, color: i.color ?? book.items[i.id]?.color ?? "#b9a98a" };
    for (const r of recipes) book.recipes[`=${r.id}`] = { id: r.id, name: r.name, in: r.in, out: [r.out], seconds: r.seconds };
    for (const { id, name, workshop: w } of builds) if (w && w.in.length) book.recipes[id] = { id, name: name ?? id, in: w.in, out: w.out, seconds: w.seconds };
  }
  return book;
}
