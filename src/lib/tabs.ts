// The tabs of the site, in the order a player learns the fight: see it played correctly, learn it,
// practice it, then test it against the clock. Each tab has its page in src/pages/, and App.tsx
// draws it at the tab's route.

import { withoutFight } from "./fightScope";

export interface TabInfo {
  /** The address of the tab, such as "/sheet". */
  path: string;
  label: string;
  /** The tab's one-line intro, at the top of its page. */
  lede: string;
  /** The tab's route pattern, after the fight's id: "learn/:card?". Home has none: it is the
      fight's own address. A part with "?" may be left out, and the page reads it with useParams(). */
  route?: string;
}

// TS note: `as const` keeps each path as its exact text, and `satisfies` checks the list against
// TabInfo without widening it, so TabPath below is the union of the six paths.
export const TABS = [
  { path: "/", label: "Home", lede: "Practice a raid fight for your role, away from the raid." },
  {
    path: "/watch",
    label: "Watch",
    lede: "The whole fight, played correctly for your role. Watch it first, then learn and practice it.",
    route: "watch/:code?/:picks?",
  },
  {
    path: "/learn",
    label: "Learn",
    lede: "What each mechanic does, what you do in it, and what comes next. Pick an answer, then Lock In.",
    route: "learn/:card?",
  },
  {
    path: "/practice",
    label: "Practice",
    lede: "Click where you stand. One mechanic at a time, no timer.",
    route: "practice/:drill?/:code?",
  },
  {
    path: "/challenge",
    label: "Challenge",
    lede: "The same questions, fast: timed questions, or the whole fight on the clock.",
    route: "challenge/:mode?",
  },
  { path: "/sheet", label: "Cheat Sheet", lede: "Every mechanic with its picture, and your timeline, on one page.", route: "sheet" },
] as const satisfies readonly TabInfo[];

/** A tab's address: "/", "/watch", "/learn"... A mistyped one does not type check. */
export type TabPath = (typeof TABS)[number]["path"];

/** The tab at a tab's address. */
export function tabAt(path: TabPath): TabInfo {
  const tab = TABS.find((t) => t.path === path);
  // Only a value from outside the type check (a cast) can miss.
  if (!tab) throw new Error(`No tab at ${path}`);
  return tab;
}

/** The tab of an address, with or without its fight: "/learn/k-sword" and "/m11s/learn/k-sword"
    are on the Learn tab, and only "/" and "/m11s" are on Home. */
export function tabOf(pathname: string): TabInfo | undefined {
  const page = withoutFight(pathname);
  return TABS.find((t) => (t.path === "/" ? page === "/" : page === t.path || page.startsWith(`${t.path}/`)));
}

/** The site's name, last in every page title. */
export const SITE_NAME = "FFXIV Raid Drills";

/** A page's title, the most specific part first, then the site name: "Dance of Domination – Learn –
    M11S – FFXIV Raid Drills". Empty parts drop out. A screen reader reads it on each new page, and
    Share sends it with the link. */
export const pageTitle = (...parts: readonly (string | undefined)[]): string => [...parts, SITE_NAME].filter(Boolean).join(" – ");
