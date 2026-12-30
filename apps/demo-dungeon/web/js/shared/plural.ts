/** The word for `n` things. */
export const plural = (n: number, one: string, more = `${one}s`) => n > 1 ? more : one;
