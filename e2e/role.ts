import type { Page } from "@playwright/test";
import type { ReadyRole } from "../src/lib/party";
import { ROLE_STORAGE } from "../src/stores/role";

/** Opens every page of the test as `role`: saves it where the role store reads it on load. */
export async function saveRole(page: Page, role: ReadyRole): Promise<void> {
  const saved = JSON.stringify({ state: { role }, version: ROLE_STORAGE.version });
  await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [ROLE_STORAGE.name, saved] as const);
}
