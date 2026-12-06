// What only the browser's real CSS shows: the prompt bar sticks to the top of a phone's screen and
// not a wide one's, and a row of chips that does not fit fades its edge.
import { expect, type Locator, test } from "@playwright/test";

/** True when the element, or a box around it, sticks to the top of the screen. */
const sticks = (el: Locator): Promise<boolean> =>
  el.evaluate((start) => {
    for (let e: Element | null = start; e; e = e.parentElement) if (getComputedStyle(e).position === "sticky") return true;
    return false;
  });

test("on a phone, Practice's prompt bar stays at the top while you scroll", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/practice/m-void/K7Q2");
  const showMe = page.getByRole("button", { name: "Show Me" });
  expect(await sticks(showMe)).toBe(true);
  await page.mouse.wheel(0, 1500);
  await expect(showMe).toBeInViewport();
});

test("on a wide screen, Practice's prompt bar stays in its column", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/practice/m-void/K7Q2");
  expect(await sticks(page.getByRole("button", { name: "Show Me" }))).toBe(false);
});

test("a row of chips that does not fit fades its right edge, where more chips are", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/learn");
  const row = page.getByRole("group", { name: "Go to a Mechanic" });
  // The first chip is the current one, so the row starts at its left end: the gradient runs to the
  // left. A browser writes that direction as "to left" or as 270deg.
  await expect.poll(() => row.evaluate((el) => getComputedStyle(el).maskImage)).toMatch(/^linear-gradient\((to left|270deg),/);
});
