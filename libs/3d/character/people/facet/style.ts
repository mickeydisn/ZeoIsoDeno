/**
 * The switch of the faceted look: the man without a trade wears it, the other trades keep the old look until the owner
 * has judged him. `facet` on a look forces one or the other (sheets, comparisons).
 */
export const PEOPLE_STYLE = {
  /** The man painted from the sheets (../sheet): he replaces the faceted one while it is on. */
  sheet: true,
  facets: true,
};

export const wearsFacets = (look: { sex: string; trade: string; facet?: boolean }): boolean => look.facet ?? (PEOPLE_STYLE.facets && look.sex === "male" && look.trade === "none");
