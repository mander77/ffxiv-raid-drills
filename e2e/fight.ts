import type { Page } from "@playwright/test";

/** The fight the browser tests play. Its id starts each address inside it: with one fight the site
    also opens an address with no id, but with two it asks you to pick a fight there. */
export const FIGHT_ID = "m11s";

/** An address inside the fight: "/sheet" gives "/m11s/sheet". */
export const inFight = (path: string): string => `/${FIGHT_ID}${path}`;

/** Opens a page of the fight, by its address inside the fight ("/learn/k-raw-axe"). */
export const openInFight = (page: Page, path: string) => page.goto(inFight(path));
