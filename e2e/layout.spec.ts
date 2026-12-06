// What only the browser's real CSS shows: the prompt bar sticks to the top of a phone's screen and
// not a wide one's, and a row of chips that does not fit fades its edge.
import { expect, type Locator, type Page, test } from "@playwright/test";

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

/** The chip row on a phone's Learn page, at its left end: the first chip is the current one. */
async function chipRow(page: Page): Promise<Locator> {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/learn");
  return page.getByRole("group", { name: "Go to a Mechanic" });
}

const maskOf = (row: Locator): Promise<string> => row.evaluate((el) => getComputedStyle(el).maskImage);

// The gradient's direction: the dev server keeps the words ("to left"), the built site that CI
// tests writes an angle ("270deg").
const TO_LEFT = /to left|270deg/;
const TO_RIGHT = /to right|\b90deg/;

/** Scrolls the row to a place, given as a share of how far it can scroll (0 to 1), and waits
    for its scroll event. */
const scrollRowTo = (row: Locator, share: number): Promise<void> =>
  row.evaluate(
    (el, s) =>
      new Promise<void>((done) => {
        el.addEventListener("scroll", () => done(), { once: true });
        el.scrollLeft = (el.scrollWidth - el.clientWidth) * s;
      }),
    share,
  );

test("a row of chips that does not fit fades each edge with more chips past it", async ({ page }) => {
  const row = await chipRow(page);
  // At the left end, only the right edge fades: the gradient runs to the left.
  await expect.poll(() => maskOf(row)).toMatch(TO_LEFT);

  // In the middle, both edges fade: the gradient ends at 100%.
  await scrollRowTo(row, 0.5);
  await expect.poll(() => maskOf(row)).toContain("100%");

  // At the right end, only the left edge fades.
  await scrollRowTo(row, 1);
  await expect.poll(() => maskOf(row)).toMatch(TO_RIGHT);
  expect(await maskOf(row)).not.toContain("100%");
});

test("a sideways scroll of the row of chips stays where the player put it", async ({ page }) => {
  const row = await chipRow(page);
  await row.hover();
  await page.mouse.wheel(300, 0);
  // The scroll fades the left edge too, so the row draws again; it must not snap back to the
  // current chip, at the left end.
  await expect.poll(() => maskOf(row)).not.toMatch(TO_LEFT);
  expect(await row.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
});
