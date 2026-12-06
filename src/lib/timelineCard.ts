import type { QuizItem } from "../types";

/** The timeline row a Timeline card asks about (ids "n-<row>" and "r-<row>": row <row> just
    happened; "h-<row>": the raidwide in row <row> just hit), or null for any other card. */
export function timelineRowOf(item: QuizItem): number | null {
  const m = /^[nrh]-(\d+)$/.exec(item.id);
  return m ? Number(m[1]) : null;
}
