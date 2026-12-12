// The site in every browser: each tab opens, the header scrolls away on a phone, a Learn card and a timeline card can be answered,
// the Light Party switch changes your role, a click on Practice's list of mechanics opens one, Challenge runs a quick round, and
// Watch opens a shared link to the player.
import { expect, type Locator, test } from "@playwright/test";
import { TABS } from "../src/lib/tabs";
import { openInFight } from "./fight";

test("each tab opens from the header", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/");
  const tabs = page.getByRole("navigation", { name: "Tabs" });
  for (const t of TABS) {
    await tabs.getByRole("link", { name: t.label, exact: true }).click();
    // The link of the tab you are on is marked, and its page shows.
    await expect(tabs.getByRole("link", { name: t.label, exact: true })).toHaveAttribute("aria-current", "page");
    await expect(page.locator("main")).not.toBeEmpty();
    // Every tab but Home starts with its one-line intro.
    if (t.path !== "/") await expect(page.getByText(t.lede)).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test("on a phone the header scrolls away, so the whole arena is in view", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openInFight(page, "/practice");
  // Scroll the arena to the top of the screen, where a sticky header would cover it.
  const arena = page.getByRole("img", { name: /^Arena/ }).first();
  await arena.evaluate((el) => el.scrollIntoView({ block: "start" }));
  // The page may end before the header is all gone; it is enough that it moved up out of the way.
  await expect(arena).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("banner")).not.toBeInViewport({ ratio: 0.5 });
});

test("on a phone one button opens the tabs, and a tab goes there", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openInFight(page, "/learn");
  // The row of tabs is hidden; the button names the tab you are on.
  await expect(page.getByRole("navigation", { name: "Tabs" })).toBeHidden();
  const button = page.getByRole("button", { name: "Tabs. You are on Learn" });
  await expect(button).toBeInViewport();
  await button.click();
  const sheet = page.getByRole("dialog", { name: "Tabs" });
  await sheet.getByRole("link", { name: "Cheat Sheet" }).click();
  await expect(page).toHaveURL(/\/sheet$/);
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("button", { name: "Tabs. You are on Cheat Sheet" })).toBeVisible();
});

test("on a phone the tab button and the role switch share one row", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openInFight(page, "/sheet");
  const button = page.getByRole("button", { name: "Tabs. You are on Cheat Sheet" });
  const group = page.getByRole("radiogroup", { name: "Light Party" });
  // The same row: the switch sits on the button's line, not above it.
  await expect.poll(async () => Math.abs(((await group.boundingBox())?.y ?? 0) - ((await button.boundingBox())?.y ?? 0))).toBeLessThan(8);
});

test("on a tall wide screen, Practice's list of mechanics runs on to the bottom of the screen", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 1000 });
  await openInFight(page, "/practice");
  const list = page.getByRole("navigation", { name: "Mechanics" });
  await expect(list).toBeVisible();
  const bottom = async (): Promise<number> => {
    const box = await list.boundingBox();
    return (box?.y ?? 0) + (box?.height ?? 0);
  };
  // The arena is about 360 pixels tall here; the list goes on to the screen's bottom margin.
  await expect.poll(bottom).toBeGreaterThan(900);
  // The footer starts below it.
  const footer = page.getByRole("contentinfo");
  await expect.poll(async () => ((await footer.boundingBox())?.y ?? 0) - (await bottom())).toBeGreaterThanOrEqual(0);
});

test("on a wide screen, Next stays in view after a Learn card's answer", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openInFight(page, "/learn/k-raw-first");
  await expect(page.getByRole("button", { name: "Lock In" })).toBeVisible();
  await page.keyboard.press("1");
  await page.getByRole("button", { name: "Lock In" }).click();
  // The card's own Next, under the answers: not the Next card button at the top.
  await expect(page.getByRole("button", { name: "Next", exact: true })).toBeInViewport({ ratio: 1 });
});

test("on a wide screen the header stays at the top", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openInFight(page, "/sheet");
  // The page loads from its own file: wait for it, so there is something to scroll.
  await expect(page.getByRole("navigation", { name: "Sections on this page" })).toBeVisible();
  await page.evaluate(() => window.scrollBy(0, 600));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await expect(page.getByRole("banner")).toBeInViewport();
});

test("an address with no page opens Home", async ({ page }) => {
  await page.goto("/mech/k-sword");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "Start Here" })).toBeVisible();
});

test("a Learn card: pick an answer, lock it in, and go on", async ({ page }) => {
  // The first mechanic card, with its arena picture.
  await openInFight(page, "/learn/k-raw-first");
  const first = page.url();
  // Wait for the card, so its keys listen before the test presses one.
  await expect(page.getByRole("button", { name: "Lock In" })).toBeVisible();
  await page.keyboard.press("1");
  await expect(page.getByRole("img", { name: "Arena picture of answer 1." })).toBeVisible();
  await page.getByRole("button", { name: "Lock In" }).click();
  await expect(page.getByRole("img", { name: "Arena picture. The green area shows the answer." })).toBeVisible();
  await expect(page.getByText("Correct answer.")).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page).not.toHaveURL(first);
});

test("in dark mode, the correct answer shows green and an incorrect pick red", async ({ page }) => {
  // With no saved choice, the site follows the computer's setting: dark here.
  await page.emulateMedia({ colorScheme: "dark" });
  await openInFight(page, "/learn/k-raw-first");
  await page.getByRole("button", { name: /The party stacks north/ }).click();
  await page.getByRole("button", { name: "Lock In" }).click();
  // The dark values of --success and --danger in app.css.
  await expect
    .poll(() => oklchOf(page.getByRole("button", { name: /Tanks spread, and the party stacks south/ })))
    .toEqual(closeTo(0.317, 0.05, 161.729));
  await expect.poll(() => oklchOf(page.getByRole("button", { name: /The party stacks north/ }))).toEqual(closeTo(0.27, 0.046, 24.727));
});

// The numbers of an element's oklch background colour. Browsers write them with more or fewer
// digits (WebKit: 161.729004), so the test compares them to 3 decimal places, as app.css writes them.
async function oklchOf(locator: Locator): Promise<number[]> {
  const color = await locator.evaluate((el) => getComputedStyle(el).backgroundColor);
  return (color.match(/^oklch\((.*)\)$/)?.[1] ?? "").split(" ").map(Number);
}

function closeTo(...numbers: number[]) {
  return numbers.map((n) => expect.closeTo(n, 3));
}

test("a timeline card in Learn: pick, Lock In, and the coming names show", async ({ page }) => {
  await openInFight(page, "/learn/n-0");
  await expect(page.getByText("? ? ?").first()).toBeVisible();
  await page.getByRole("button", { name: /^1/ }).click();
  await expect(page.getByText("? ? ?").first()).toBeVisible();
  await page.getByRole("button", { name: "Lock In" }).click();
  await expect(page.getByText("? ? ?")).toHaveCount(0);
  await expect(page.getByText("Correct answer.")).toBeVisible();
});

test("on the Cheat Sheet, the corner buttons go to the next section, the one before and the top", async ({ page }) => {
  await openInFight(page, "/sheet");
  const go = page.getByRole("navigation", { name: "Go to a section" });
  await expect(go).toHaveCount(0);
  await page.getByText("Ecliptic Fireball", { exact: true }).scrollIntoViewIfNeeded();
  await go.getByRole("link", { name: "↓ Panic reset" }).click();
  await expect(page.getByText("Feet: go to your spot for the next mechanic.")).toBeInViewport();
  await go.getByRole("link", { name: "↑ Phase 4" }).click();
  await expect(page.getByRole("heading", { name: "Phase 4: Ecliptic Stampede" })).toBeInViewport();
  await go.getByRole("link", { name: "↑ Top" }).click();
  await expect(page.getByRole("heading", { name: "Every Mechanic as H1" })).toBeInViewport();
  await expect(go).toHaveCount(0);
});

test("on a phone, a Cheat Sheet section button lands on its heading, and the heading stays there", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await openInFight(page, "/sheet");
  await page.getByRole("navigation", { name: "Sections on this page" }).getByRole("link", { name: "Phase 3" }).click();
  const heading = page.getByRole("heading", { name: /^Phase 3:/ });
  await expect(heading).toBeInViewport();
  // The pictures near the heading draw only now that they are near the screen: nothing above it
  // may change height when they do. So on every frame for half a second, the heading stays its
  // scroll margin from the top of the screen.
  const offsets = await heading.evaluate(
    (h) =>
      new Promise<number[]>((done) => {
        const margin = Number.parseFloat(getComputedStyle(h).scrollMarginTop);
        const seen: number[] = [];
        const end = performance.now() + 500;
        const frame = (now: number): void => {
          seen.push(Math.round(h.getBoundingClientRect().top - margin));
          if (now < end) requestAnimationFrame(frame);
          else done(seen);
        };
        requestAnimationFrame(frame);
      }),
  );
  expect(new Set(offsets)).toEqual(new Set([0]));
});

test("the Light Party switch changes your role on the Cheat Sheet", async ({ page }) => {
  await openInFight(page, "/sheet");
  await expect(page.getByText("Your Timeline as H1")).toBeVisible();
  await page.getByRole("radio", { name: "2" }).click();
  await expect(page.getByText("Your Timeline as H2")).toBeVisible();
  // The role stays after a reload.
  await page.reload();
  await expect(page.getByText("Your Timeline as H2")).toBeVisible();
});

test("Practice: a correct click and an incorrect click on the arena", async ({ page }) => {
  const { DRILLS } = await import("../src/data/fights/m11s/drills");
  const { buildPattern } = await import("../src/lib/practice");
  const { zoneCenter } = await import("../src/lib/geometry");
  const { askedZone } = await import("../src/lib/scoring");
  const drill = DRILLS.find((m) => m.id === "m-raw-axe");
  if (!drill) throw new Error("no m-raw-axe");
  const code = "K7Q2";
  const pattern = buildPattern(drill, "H1", code);
  const zone = askedZone(pattern.scene.steps[0], [], pattern.quarterTurns);
  if (!zone) throw new Error("no zone");
  const correct = zoneCenter(zone);

  const arena = page.getByRole("img", { name: "Arena map. Click where you stand." });
  /** Click a spot given in arena units: the picture's own screen matrix turns it into pixels. */
  const clickAt = async (p: readonly number[]): Promise<void> => {
    const at = await arena.evaluate((svg: SVGSVGElement, q) => {
      const m = svg.getScreenCTM();
      const s = new DOMPoint(q[0], q[1]).matrixTransform(m ?? undefined);
      return [s.x, s.y];
    }, p);
    await page.mouse.click(at[0], at[1]);
  };

  await openInFight(page, `/practice/${drill.id}/${code}`);
  await clickAt(correct);
  await expect(page.getByRole("status")).toHaveText("Correct");
  await page.getByRole("button", { name: "Reset" }).click();
  await clickAt([-3, -5]);
  await expect(page.getByRole("status")).toHaveText("Not there");
});

test("Practice: Next mechanic after Void Stardust's eight steps opens its second time", async ({ page }) => {
  await openInFight(page, "/practice/m-void/K7Q2");
  const arena = page.getByRole("img", { name: "Arena map. Click where you stand." });
  // A click in the arena's corner is off every spot: each step is incorrect, then Next step.
  for (let s = 1; s <= 8; s++) {
    await arena.click({ position: { x: 4, y: 4 } });
    if (s < 8) await page.getByRole("button", { name: "Next Step" }).click();
  }
  await expect(page.getByRole("status")).toHaveText(/of 8 correct/);
  await page.getByRole("button", { name: "Next Mechanic" }).click();
  await expect(page).toHaveURL(/\/practice\/m-void-2\/[^/]+$/);
  await expect(page.getByRole("heading", { name: "Void Stardust (Second Time)" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Show Me" })).toBeVisible();
});

for (const [screen, width] of [
  ["a wide screen", 1280],
  ["a phone", 375],
] as const) {
  test(`Practice on ${screen}: a click on the list of mechanics opens one and leaves the list still`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await openInFight(page, "/practice/m-assault/K7Q2");
    // One line shows at a time: beside the arena on a wide screen, sideways under it on a phone.
    const line = page.getByRole("navigation", { name: "Mechanics" }).filter({ visible: true });
    const link = line.getByRole("link", { name: "Raw Steel Trophy: Scythe" });
    /** Where the mechanic sits inside the line, whatever the page's scroll. */
    const inLine = () =>
      link.evaluate((a: HTMLElement) => {
        const nav = a.closest("nav");
        return [a.offsetLeft - (nav?.scrollLeft ?? 0), a.offsetTop - (nav?.scrollTop ?? 0)];
      });
    const before = await inLine();
    await link.click();
    await expect(page).toHaveURL(/\/practice\/m-raw-scythe\/[^/]+$/);
    await expect(line.locator("[aria-current=page]")).toHaveText(/Scythe/);
    // The mechanic you clicked stays under your pointer: the line does not move.
    await expect.poll(inLine).toEqual(before);
    // With a mouse, a drag along the line scrolls it, and opens nothing.
    const box = await line.boundingBox();
    if (!box) throw new Error("no line");
    const scroll = () => line.evaluate((el) => el.scrollTop + el.scrollLeft);
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(width === 375 ? x - 120 : x, width === 375 ? y : y - 120, { steps: 10 });
    await page.mouse.up();
    await expect.poll(scroll).toBeGreaterThan(0);
    await expect(page).toHaveURL(/\/practice\/m-raw-scythe\/[^/]+$/);
    // The page itself never scrolls sideways.
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  });
}

test("Challenge: a quick round asks timed cards", async ({ page }) => {
  await openInFight(page, "/challenge");
  await page.getByRole("button", { name: "Start the Quick Round" }).click();
  await expect(page.getByText("Card 1 of 12")).toBeVisible();
  await expect(page.getByText("Read", { exact: true })).toBeVisible();
  await page.getByRole("group", { name: "Answers" }).getByRole("button").first().click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Card 2 of 12")).toBeVisible();
});

test("Challenge: the quick round and the run have their own address, so Back and a reload stay on Challenge", async ({ page }) => {
  await openInFight(page, "/challenge");
  await page.getByRole("button", { name: "Start the Run" }).click();
  await expect(page).toHaveURL(/\/challenge\/run$/);
  await expect(page.getByText(/Mechanic 1 of \d+/)).toBeVisible();
  // Back: the start of Challenge.
  await page.goBack();
  await expect(page).toHaveURL(/\/challenge$/);
  await expect(page.getByRole("button", { name: "Start the Run" })).toBeVisible();
  // A reload of the quick round starts a new one.
  await page.getByRole("button", { name: "Start the Quick Round" }).click();
  await expect(page).toHaveURL(/\/challenge\/quick$/);
  await page.reload();
  await expect(page.getByText("Card 1 of 12")).toBeVisible();
});

test("Watch: a shared link opens the player paused at its moment, and Space plays it", async ({ page }) => {
  await openInFight(page, "/watch/K7Q2?t=46");
  await expect(page.getByRole("heading", { name: "Assault Evolved" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();
  await expect(page.getByRole("slider", { name: "Fight time" })).toHaveAttribute("aria-valuenow", "46");
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  // Playing, the address no longer holds a moment.
  await expect(page).toHaveURL(/\/watch\/K7Q2$/);
});

test("Watch: the paused player writes nothing on the page, and a seek while paused still moves every cast", async ({ page }) => {
  await openInFight(page, "/watch/K7Q2?t=20");
  const casts = page.getByRole("region", { name: "Casts coming up" }).getByRole("listitem");
  await expect(casts.filter({ hasText: "Assault Evolved" }).first()).toHaveText("29Assault Evolved");
  // Paused, nothing moves, so nothing is written: count the changes over half a second, until the
  // page has settled after it opened.
  const changes = () =>
    page.evaluate(
      () =>
        new Promise<number>((done) => {
          let n = 0;
          const observer = new MutationObserver((list) => {
            n += list.length;
          });
          observer.observe(document, { attributes: true, childList: true, characterData: true, subtree: true });
          setTimeout(() => {
            observer.disconnect();
            done(n);
          }, 500);
        }),
    );
  await expect.poll(changes).toBe(0);
  // On 5 seconds, still before the first mechanic: casts come into view, and each one moves to
  // its place, though the clock stands still.
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(/\/watch\/K7Q2\?t=25$/);
  await expect(casts.filter({ hasText: "Assault Evolved 1" })).toHaveText("26Assault Evolved 1");
  await expect.poll(() => casts.evaluateAll((items) => items.filter((li) => (li as HTMLElement).style.transform === "").length)).toBe(0);
});

test("Watch: in the player on a wide screen, the step chips' ring fits inside the scrolling panel", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openInFight(page, "/watch/2FFV?t=73.7");
  const chips = page.getByRole("list", { name: "Steps" }).getByRole("button");
  await expect(chips.first()).toHaveAttribute("aria-current", "step");
  // Every chip, since any can get the ring: the ring (2 px and its 2 px offset) is 4 px around the chip,
  // and no parent that clips sideways may cut it off.
  const cut = await chips.evaluateAll((buttons) =>
    buttons.flatMap((b) => {
      const r = b.getBoundingClientRect();
      const out: string[] = [];
      for (let e = b.parentElement; e; e = e.parentElement) {
        if (getComputedStyle(e).overflowX === "visible") continue;
        const box = e.getBoundingClientRect();
        if (r.left - 4 < box.left || r.right + 4 > box.right) out.push(b.textContent ?? "");
      }
      return out;
    }),
  );
  expect(cut).toEqual([]);
});

test("Watch: in the player, a click on a cast coming up pauses 3 seconds before it", async ({ page }) => {
  await openInFight(page, "/watch/K7Q2?t=25");
  await page.getByRole("region", { name: "Casts coming up" }).getByRole("button", { name: "Go to Assault Evolved 1" }).click();
  // Assault Evolved 1 goes off at 50.4, so the clock stops at 47.4.
  await expect(page).toHaveURL(/\/watch\/K7Q2\?t=47\.4$/);
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();
});
