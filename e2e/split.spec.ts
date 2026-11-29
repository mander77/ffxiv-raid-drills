// The Arena Split on a phone and a wide screen: the arena frames your platform, large enough to
// see the correct area, and a click where that area is drawn counts as correct.
import { expect, type Page, test } from "@playwright/test";

/** A point inside the correct area Show Me draws, in page pixels: of the points inside its
    shape, the one nearest its middle. Also its drawn width and height. */
function drawnAnswer(page: Page): Promise<{ at: [number, number]; w: number; h: number }> {
  return page.locator("svg.arena [data-layer=zones] .zone.pick").evaluateAll((els) => {
    const inside: [number, number][] = [];
    let w = 0;
    let h = 0;
    for (const el of els as SVGGeometryElement[]) {
      const box = el.getBoundingClientRect();
      w = Math.max(w, box.width);
      h = Math.max(h, box.height);
      const toShape = el.getScreenCTM()?.inverse();
      for (let x = box.left; x <= box.right; x += 0.5)
        for (let y = box.top; y <= box.bottom; y += 0.5)
          if (el.isPointInFill(new DOMPoint(x, y).matrixTransform(toShape))) inside.push([x, y]);
    }
    if (inside.length === 0) throw new Error("no correct area drawn");
    const mid = [inside.reduce((a, p) => a + p[0], 0) / inside.length, inside.reduce((a, p) => a + p[1], 0) / inside.length];
    const near = (p: [number, number]): number => Math.hypot(p[0] - mid[0], p[1] - mid[1]);
    return { at: inside.reduce((a, p) => (near(p) < near(a) ? p : a)), w, h };
  });
}

for (const [screen, width] of [
  ["a phone", 375],
  ["a wide screen", 1280],
] as const) {
  for (const [drill, code, steps] of [
    // H1 with a Fire Breath marker: three puddles, then the waymark's corner.
    ["m-split-fire", "2345", 4],
    // H1's tower half, a thin area.
    ["m-split-tower", "UEHC", 1],
  ] as const) {
    test(`Arena Split on ${screen}: a click on the drawn correct area counts as correct (${drill})`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      // No slide between platforms, so each click lands on a still picture.
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(`/practice/${drill}/${code}`);
      for (let step = 1; step <= steps; step++) {
        await page.getByRole("button", { name: "Show Me" }).click();
        // The middle of the screen: on a phone the prompt bar sticks over the top of the page.
        await page.locator("svg.arena").evaluate((svg) => svg.scrollIntoView({ block: "center" }));
        const { at, w, h } = await drawnAnswer(page);
        // Drawn at the square arena's size: even the smallest area is a fair target on a phone.
        expect(Math.min(w, h), `step ${step}: the correct area is too small to see`).toBeGreaterThanOrEqual(20);
        await page.mouse.click(at[0], at[1]);
        // A drill of several steps asks the next one at once; its step chips keep each result
        // (after the last step they turn into buttons, to review each step).
        const chip = { name: `Step ${step}, correct` };
        if (steps > 1) await expect(page.getByRole("listitem", chip).or(page.getByRole("button", chip))).toBeVisible();
        else await expect(page.getByRole("status")).toHaveText("Correct");
      }
    });
  }
}
