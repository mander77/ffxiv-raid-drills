// The Arena Split on a phone and a wide screen: the arena frames your platform, large enough to
// see the correct area, with nothing drawn past its edge and every portal of yours in view (or, for
// a portal across, its mark at the edge), and a click where the correct area is drawn counts as
// correct.
import { expect, type Locator, type Page, test } from "@playwright/test";

/** The arena you play on: a picture named "Arena map...". */
const arenaOf = (page: Page): Locator => page.getByRole("img", { name: /^Arena map/ });

/** A point inside the correct area Show Me draws, in page pixels: of the points inside its
    shape, the one nearest its middle. Also its drawn width and height. */
function drawnAnswer(page: Page): Promise<{ at: [number, number]; w: number; h: number }> {
  return arenaOf(page)
    .locator("[data-layer=zones] .zone.pick")
    .evaluateAll((els) => {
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

/** A box in page pixels: left, top, right, bottom. */
type Box = [number, number, number, number];

/** What the arena shows of the split, in page pixels (`frame`: the floor's width, the picture's
    height, where it is clipped), and the boxes of your platform's portals and of your tether. Your
    platform is the one the picture frames; with the whole split, both are. Another player's tether
    can run to the other platform, out of the frame, so it is left out. */
function splitPieces(page: Page): Promise<{ frame: Box; view: string; mine: { what: string; box: Box }[] }> {
  return arenaOf(page).evaluate((svg: SVGSVGElement) => {
    const world = svg.querySelector<SVGGElement>("rect.floor")?.parentElement as SVGGElement | null;
    const ctm = svg.getScreenCTM();
    const vb = svg.viewBox.baseVal;
    if (!world || !ctm) throw new Error("no split arena");
    const at = (x: number, y: number): DOMPoint => new DOMPoint(x, y).matrixTransform(ctm);
    const [a, b] = [at(0, vb.y), at(100, vb.y + vb.height)];
    // The framed side, from where the arena's middle lands: right of the picture's middle when
    // the west platform is framed, left of it for the east one, on it for the whole split.
    const middle = new DOMPoint(50, 50).matrixTransform(world.getScreenCTM() ?? undefined).x - (a.x + b.x) / 2;
    const view = Math.abs(middle) < 1 ? "whole" : middle > 0 ? "west" : "east";
    const ours = (cx: number): boolean => view === "whole" || (view === "west" ? cx < 50 : cx > 50);
    const mine: { what: string; box: Box }[] = [];
    for (const el of world.querySelectorAll<SVGGraphicsElement>(".portal, .tether:not(.other)")) {
      // A portal is placed by its translate, a tether starts at its portal.
      const cx = el.classList.contains("portal")
        ? Number(el.getAttribute("transform")?.match(/translate\((-?[\d.]+)/)?.[1])
        : Number(el.querySelector("line")?.getAttribute("x1"));
      // Your portal's edge mark stands at the picture's edge, on your platform or not.
      if (!ours(cx) && !el.classList.contains("portal-edge")) continue;
      const r = el.getBoundingClientRect();
      // A piece not drawn (hidden) has no box.
      if (r.width === 0 && r.height === 0) continue;
      mine.push({ what: `${el.getAttribute("class")} at x ${cx}`, box: [r.left, r.top, r.right, r.bottom] });
    }
    return { frame: [a.x, a.y, b.x, b.y], view, mine };
  });
}

/** True when box `b` lies inside box `a`, give or take half a pixel. */
const inside = (a: Box, b: Box): boolean => b[0] >= a[0] - 0.5 && b[1] >= a[1] - 0.5 && b[2] <= a[2] + 0.5 && b[3] <= a[3] + 0.5;

for (const [screen, width] of [
  ["a phone", 375],
  ["a wide screen", 1280],
] as const) {
  // One role of each job type, both light parties.
  for (const role of ["MT", "H1", "M2", "R2"] as const) {
    for (const drill of ["m-split-line", "m-split-tower", "m-split-fire", "m-split-towers2"] as const) {
      test(`Arena Split on ${screen}: nothing draws past the arena, and your portals show (${role}, ${drill})`, async ({ page }) => {
        await page.addInitScript((s) => localStorage.setItem("raid-drills-role", JSON.stringify({ state: { role: s }, version: 1 })), role);
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.goto(`/practice/${drill}/R4DZ`);
        // count() does not wait, so wait for the page (it loads from its own file) to draw. A drill
        // with one step has no step chips.
        await expect(page.getByRole("button", { name: "Show Me" })).toBeVisible();
        const steps = Math.max(1, await page.getByRole("list", { name: "Steps" }).getByRole("listitem").count());
        let checked = 0;
        for (let step = 1; step <= steps; step++) {
          const { frame, view, mine } = await splitPieces(page);
          for (const { what, box } of mine) expect(inside(frame, box), `step ${step} (${view}): ${what} is cut off`).toBe(true);
          checked += mine.length;
          // Nothing on the arena covers the prompt bar's Reset button: it is on top where it stands.
          const reset = page.getByRole("button", { name: "Reset" });
          const covered = await reset.evaluate((button) => {
            const r = button.getBoundingClientRect();
            const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            return !top || !button.contains(top);
          });
          expect(covered, `step ${step}: the arena covers the Reset button`).toBe(false);
          await page.getByRole("button", { name: "Show Me" }).click();
          await arenaOf(page).evaluate((svg) => svg.scrollIntoView({ block: "center" }));
          const { at } = await drawnAnswer(page);
          await page.mouse.click(at[0], at[1]);
          const chip = { name: `Step ${step}, correct` };
          if (steps > 1) await expect(page.getByRole("listitem", chip).or(page.getByRole("button", chip))).toBeVisible();
          else await expect(page.getByRole("status")).toHaveText("Correct");
        }
        // Fire Breath always ends on the portal lines' portals, past your platform's north or south wall.
        if (drill === "m-split-fire") expect(checked, "no portal of yours was on the arena").toBeGreaterThan(0);
      });
    }
  }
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
        await arenaOf(page).evaluate((svg) => svg.scrollIntoView({ block: "center" }));
        const { at, w, h } = await drawnAnswer(page);
        // Drawn at the square arena's size: even the smallest area is a fair target on a phone.
        // Fire Breath's last step zooms out a little, to show the portals past the platform's
        // north or south wall, so its area is drawn smaller (still larger than the whole split's).
        const least = drill === "m-split-fire" && step === steps ? 15 : 20;
        expect(Math.min(w, h), `step ${step}: the correct area is too small to see`).toBeGreaterThanOrEqual(least);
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
