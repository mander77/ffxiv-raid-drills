// On a phone the arena stays still from one step and mechanic to the next, so the player never has
// to find it again before a click: nothing above it changes height.
import { expect, type Page, test } from "@playwright/test";
import { arenaOf } from "./arena";
import { openInFight } from "./fight";

/** The arena's box on the screen, once the page has settled: read after each drawn frame, until
    two frames in a row give the same box. */
async function arenaBox(page: Page): Promise<{ top: number; left: number; width: number; height: number }> {
  return arenaOf(page).evaluate(async (svg) => {
    const drawn = (): Promise<DOMRect> =>
      new Promise((done) => requestAnimationFrame(() => setTimeout(() => done(svg.getBoundingClientRect()))));
    let last = await drawn();
    for (let i = 0; i < 10; i++) {
      const r = await drawn();
      const same = r.top === last.top && r.left === last.left && r.width === last.width && r.height === last.height;
      last = r;
      if (same) break;
    }
    return { top: last.top, left: last.left, width: last.width, height: last.height };
  });
}

/** Scrolls the page so the whole arena is on the screen, as a player does before they click. */
async function scrollToArena(page: Page, top: number): Promise<void> {
  await arenaOf(page).evaluate((svg, at) => window.scrollBy(0, svg.getBoundingClientRect().top - at), top);
}

/** Fails when the arena moved or changed size by more than a pixel. */
function expectStill(box: Awaited<ReturnType<typeof arenaBox>>, start: typeof box, when: string): void {
  for (const k of ["top", "left", "width", "height"] as const)
    expect(Math.abs(box[k] - start[k]), `${when}: the arena's ${k} went from ${start[k]} to ${box[k]}`).toBeLessThanOrEqual(1);
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
});

test("on a phone, the arena stays still through the whole fight in Watch the Correct Moves", async ({ page }) => {
  // 132 moves: more than the default time.
  test.slow();
  // Paused at the start: each step of the clock below shows the fight at a new moment.
  await openInFight(page, "/watch/K7Q2?t=0.1");
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();
  await scrollToArena(page, 20);
  const start = await arenaBox(page);
  const slider = page.getByRole("slider", { name: "Fight time" });
  const end = Number(await slider.getAttribute("aria-valuemax"));
  // The Right arrow moves the clock on 5 seconds: every mechanic, and the time between them.
  for (let at = 5; at < end; at += 5) {
    const before = Number(await slider.getAttribute("aria-valuenow"));
    await page.keyboard.press("ArrowRight");
    // The clock has moved once the slider says so.
    await expect.poll(async () => Number(await slider.getAttribute("aria-valuenow")), `at ${at} s`).toBeGreaterThan(before);
    expectStill(await arenaBox(page), start, `at ${at} s`);
  }
});

test("on a phone, the arena stays still through a Practice drill", async ({ page }) => {
  // H1 (the role a new player starts on) gets the longest prompt of all here, at step 2.
  await openInFight(page, "/practice/m-ecl-start/R4DZ");
  await expect(page.getByRole("button", { name: "Show Me" })).toBeVisible();
  await scrollToArena(page, 120);
  const start = await arenaBox(page);
  const chips = page.getByRole("list", { name: "Steps" });
  const steps = await chips.getByRole("listitem").count();
  for (let step = 1; step <= steps; step++) {
    // A click away from the correct spot: the result and the correct move show above the arena.
    await page.mouse.click(start.left + start.width / 2, start.top + start.height * 0.3);
    // The step's chip says how it went (after the last step, the chips are buttons to review a
    // step). An incorrect answer waits for Next Step; a correct one, the odd click that lands in the
    // correct area, goes on by itself.
    await expect(chips.getByLabel(new RegExp(`^Step ${step}, (correct|incorrect)$`))).toBeVisible();
    expectStill(await arenaBox(page), start, `step ${step}, answered`);
    if (step === steps) break;
    if (await chips.getByLabel(`Step ${step}, incorrect`).isVisible()) await page.getByRole("button", { name: "Next Step" }).click();
    await expect(chips.getByLabel(`Step ${step + 1}, now`)).toBeVisible();
    expectStill(await arenaBox(page), start, `step ${step + 1}, asked`);
  }
});
