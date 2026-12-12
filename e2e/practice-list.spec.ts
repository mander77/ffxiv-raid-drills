// Practice's list of mechanics, beside the arena on a wide screen: what only the browser's real CSS
// shows. Every phase shows before you scroll it (a button for each, and a fade at the bottom while
// more is below), and a phase button scrolls the list, never the page.
import { expect, type Locator, test } from "@playwright/test";
import { openInFight } from "./fight";

/** The list's mask: a gradient while its bottom fades, "none" when it does not. */
const maskOf = (list: Locator): Promise<string> => list.evaluate((el) => getComputedStyle(el).maskImage);

test.beforeEach(async ({ page }) => {
  // The size of the findability test that missed Phase 4.
  await page.setViewportSize({ width: 1280, height: 800 });
  await openInFight(page, "/practice/m-raw-axe/K7Q2");
});

test("at 1280 x 800, a button for each phase shows over the list before you scroll it", async ({ page }) => {
  const list = page.getByRole("navigation", { name: "Mechanics" });
  // The list is longer than its box: Phase 3 and 4 are below it.
  await expect(list.getByRole("heading", { name: /Phase 3/ })).not.toBeInViewport();
  for (const p of ["P1", "P2", "P3", "P4"]) await expect(page.getByRole("button", { name: p, exact: true })).toBeInViewport();
  // The bottom of the list fades while more is below.
  await expect.poll(() => maskOf(list)).toContain("gradient");
});

test("a phase button scrolls the list to its phase and marks it; the page stays still", async ({ page }) => {
  const list = page.getByRole("navigation", { name: "Mechanics" });
  const p3 = page.getByRole("button", { name: "P3", exact: true });
  await p3.click();
  await expect(p3).toHaveAttribute("aria-current", "location");
  // Phase 3's heading is at the top of the box.
  await expect
    .poll(() =>
      list.evaluate((el) => {
        const heading = [...el.querySelectorAll("h3")].find((h) => h.textContent?.startsWith("Phase 3"));
        return Math.round((heading?.getBoundingClientRect().top ?? 0) - el.getBoundingClientRect().top);
      }),
    )
    .toBeLessThanOrEqual(1);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  // At the end of the list, Phase 4 is marked, and nothing more is below: no fade.
  const p4 = page.getByRole("button", { name: "P4", exact: true });
  await p4.click();
  await expect(p4).toHaveAttribute("aria-current", "location");
  await expect.poll(() => maskOf(list)).toBe("none");
});
