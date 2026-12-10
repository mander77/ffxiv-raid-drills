// What the browser tests share about the arena.
import type { Locator, Page } from "@playwright/test";

/** The arena you play on: a picture named "Arena map...". */
export const arenaOf = (page: Page): Locator => page.getByRole("img", { name: /^Arena map/ });
