// The tabs of the site, in the order a player learns the fight: see it played correctly, learn it,
// practice it, then test it against the clock. Each tab has its page in src/pages/ and its route in
// App.tsx.

import { withoutFight } from "./fightScope";

export interface TabInfo {
  /** The address of the tab, such as "/sheet". */
  path: string;
  label: string;
  /** The tab's one-line intro, at the top of its page. */
  lede: string;
}

export const TABS: readonly TabInfo[] = [
  { path: "/", label: "Home", lede: "Practice a raid fight for your role, away from the raid." },
  { path: "/watch", label: "Watch", lede: "The whole fight, played correctly for your role. Watch it first, then learn and practice it." },
  {
    path: "/learn",
    label: "Learn",
    lede: "What each mechanic does, what you do in it, and what comes next. Pick an answer, then Lock In.",
  },
  { path: "/practice", label: "Practice", lede: "Click where you stand. One mechanic at a time, no timer." },
  { path: "/challenge", label: "Challenge", lede: "The same questions, fast: timed questions, or the whole fight on the clock." },
  { path: "/sheet", label: "Cheat Sheet", lede: "Every mechanic with its picture, and your timeline, on one page." },
];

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
