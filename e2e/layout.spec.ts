// What only the browser's real CSS shows: the prompt bar sticks to the top of a phone's screen and
// not a wide one's, and never covers the arena's floor, a row of chips that does not fit fades its
// edge, Learn's Rule box leaves your answer in view, Learn and the quick round keep their answers
// on the screen, Learn's two kinds of card put the question and the answers in the same place,
// a long Learn card grows down the page with nothing scrolling inside it, the Cheat Sheet's timeline fits the screen, the header's Role box is easy to tap on a phone, and
// your own mark stands out on the arena.
import { expect, type Locator, type Page, test } from "@playwright/test";
import { arenaOf } from "./arena";
import { openInFight } from "./fight";
import { saveRole } from "./role";

/** True when the element, or a box around it, sticks to the top of the screen. */
const sticks = (el: Locator): Promise<boolean> =>
  el.evaluate((start) => {
    for (let e: Element | null = start; e; e = e.parentElement) if (getComputedStyle(e).position === "sticky") return true;
    return false;
  });

test("on a phone, Practice's prompt bar stays at the top while you scroll", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openInFight(page, "/practice/m-void/K7Q2");
  const showMe = page.getByRole("button", { name: "Show Me" });
  expect(await sticks(showMe)).toBe(true);
  await page.mouse.wheel(0, 1500);
  await expect(showMe).toBeInViewport();
});

test("on a wide screen, Practice's prompt bar stays in its column", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openInFight(page, "/practice/m-void/K7Q2");
  expect(await sticks(page.getByRole("button", { name: "Show Me" }))).toBe(false);
});

/** The parts of the arena's floor on the screen that something else covers: points along its top
    and bottom edges, and across its middle, where the topmost element is not the arena itself. */
const coveredFloor = (page: Page): Promise<string[]> =>
  arenaOf(page).evaluate((svg) => {
    const box = svg.getBoundingClientRect();
    // The floor is the 100 by 100 square in the picture's viewBox (-4 -6 108 110).
    const left = box.left + (box.width * 4) / 108;
    const width = (box.width * 100) / 108;
    const top = box.top + (box.height * 6) / 110;
    const height = (box.height * 100) / 110;
    const covered: string[] = [];
    for (const fy of [0.01, 0.5, 0.99])
      for (const fx of [0.05, 0.25, 0.5, 0.75, 0.95]) {
        const x = left + width * fx;
        const y = top + height * fy;
        if (y < 0 || y >= window.innerHeight) continue;
        const el = document.elementFromPoint(x, y);
        if (!el || !svg.contains(el)) covered.push(`(${Math.round(x)}, ${Math.round(y)}) under ${el?.textContent?.slice(0, 40)}`);
      }
    return covered;
  });

/** Checks the floor at the top of the page, with the arena's top at the top of the screen, and at
    the end of the page. */
async function expectFloorInViewAsYouScroll(page: Page): Promise<void> {
  const arena = arenaOf(page);
  await expect(arena).toBeVisible();
  const places: [string, () => Promise<void>][] = [
    ["at the top of the page", () => page.evaluate(() => window.scrollTo(0, 0))],
    ["with the arena at the top of the screen", () => arena.evaluate((svg) => window.scrollBy(0, svg.getBoundingClientRect().top))],
    ["at the end of the page", () => page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))],
  ];
  for (const [where, scroll] of places) {
    await scroll();
    await expect.poll(() => coveredFloor(page), where).toEqual([]);
  }
}

test.describe("on a phone, nothing covers the arena's floor, however far you scroll", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
  });

  test("in Practice", async ({ page }) => {
    await openInFight(page, "/practice/m-void/K7Q2");
    await expectFloorInViewAsYouScroll(page);
  });

  test("in the run, started from the end of the Challenge page", async ({ page }) => {
    await openInFight(page, "/challenge");
    // The run keeps the scroll of the page you started it from.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.getByRole("button", { name: "Start the Run" }).click();
    await expect.poll(() => coveredFloor(page)).toEqual([]);
    await expectFloorInViewAsYouScroll(page);
  });

  test("in Watch", async ({ page }) => {
    await openInFight(page, "/watch/K7Q2?t=0.1");
    await expectFloorInViewAsYouScroll(page);
  });
});

/** The chip row on a phone's Learn page, at its left end: the first chip is the current one. */
async function chipRow(page: Page): Promise<Locator> {
  await page.setViewportSize({ width: 375, height: 812 });
  await openInFight(page, "/learn");
  return page.getByRole("group", { name: "Go to a Mechanic" });
}

const maskOf = (row: Locator): Promise<string> => row.evaluate((el) => getComputedStyle(el).maskImage);

// Each faded edge adds one gradient to the mask (Tailwind's mask-l-* and mask-r-*): the left
// edge's runs to the left, the right edge's to the right. The dev server keeps the words
// ("to left"), the built site that CI tests writes an angle ("270deg").
const LEFT_FADES = /to left|270deg/;
const RIGHT_FADES = /to right|\b90deg/;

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
  // At the left end, only the right edge fades.
  await expect.poll(() => maskOf(row)).toMatch(RIGHT_FADES);
  expect(await maskOf(row)).not.toMatch(LEFT_FADES);

  // In the middle, both edges fade.
  await scrollRowTo(row, 0.5);
  await expect.poll(() => maskOf(row)).toMatch(LEFT_FADES);
  expect(await maskOf(row)).toMatch(RIGHT_FADES);

  // At the right end, only the left edge fades.
  await scrollRowTo(row, 1);
  await expect.poll(() => maskOf(row)).not.toMatch(RIGHT_FADES);
  expect(await maskOf(row)).toMatch(LEFT_FADES);
});

test("a sideways scroll of the row of chips stays where the player put it", async ({ page }) => {
  const row = await chipRow(page);
  await row.hover();
  await page.mouse.wheel(300, 0);
  // The scroll fades the left edge too, so the row draws again; it must not snap back to the
  // current chip, at the left end.
  await expect.poll(() => maskOf(row)).toMatch(LEFT_FADES);
  expect(await row.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
});

// Learn after Lock In: the Rule box shows over the answers, and the page scrolls. The answer you picked must stay in full view, its tag too,
// with the Rule box over none of it, at each place in the list. Math.random is fixed at 0, so the
// shuffle always gives the same order: as H2 on Raw Steel's axe card, the correct answer comes
// last and is the tallest, with its explanation, so an incorrect pick in 1st place is the hardest
// to keep in view.
const AXE_ANSWERS = [
  { place: 1, text: "Spread SSW, far out.", correct: false },
  { place: 2, text: "Stack south behind the boss with the party.", correct: false },
  { place: 3, text: "Stack with the tanks in front of the boss.", correct: false },
  { place: 4, text: "Spread SSE, far out.", correct: true },
];
const SCREENS = [
  { name: "a wide screen", width: 1280, height: 800 },
  { name: "a phone", width: 375, height: 812 },
];

/** The page with Math.random fixed at 0, so each shuffle and each quick round is the same, as H2. */
async function fixedAsH2(page: Page, width: number, height: number): Promise<void> {
  await page.addInitScript(() => {
    Math.random = () => 0;
  });
  await saveRole(page, "H2");
  await page.setViewportSize({ width, height });
}

for (const screen of SCREENS) {
  for (const answer of AXE_ANSWERS) {
    const how = answer.correct ? "a correct" : "an incorrect";
    test(`on ${screen.name}, after Lock In the Rule box covers none of ${how} pick in place ${answer.place}`, async ({ page }) => {
      await fixedAsH2(page, screen.width, screen.height);
      await openInFight(page, "/learn/k-raw-axe");
      const answers = page.getByRole("group", { name: "Answers" }).getByRole("button");
      await expect(answers.nth(answer.place - 1)).toContainText(answer.text);
      // Found by its text: after Lock In the other answers fold away, so its place changes.
      const pick = answers.filter({ hasText: answer.text });
      await pick.click();
      await page.getByRole("button", { name: "Lock In" }).click();

      const rule = page.getByRole("note");
      await expect(rule).toBeVisible();
      // A button clipped by its scroll column is not fully in the viewport.
      await expect(pick).toBeInViewport({ ratio: 1 });
      if (!answer.correct) await expect(pick.getByText("Your pick")).toBeInViewport({ ratio: 1 });
      const ruleBox = await rule.boundingBox();
      const pickBox = await pick.boundingBox();
      expect(ruleBox && pickBox && ruleBox.y + ruleBox.height <= pickBox.y).toBe(true);
    });
  }
}

// Learn on a phone: the answers come before the picture, so the question and every answer are on
// the screen when a card opens: a mechanic card, the tallest one (Void Stardust's sprint) and a
// timeline card. A pick then scrolls the picture into view, under the answers, which stay on the
// screen with Lock In.
for (const card of ["k-raw-axe", "k-void-sprint", "n-0"]) {
  test(`on a phone, Learn's ${card} card opens with the question and every answer on the screen`, async ({ page }) => {
    await fixedAsH2(page, 375, 812);
    await openInFight(page, `/learn/${card}`);
    const answers = page.getByRole("group", { name: "Answers" }).getByRole("button");
    await expect(answers.first()).toBeVisible();
    await expect(page.getByRole("heading", { level: 2 })).toBeInViewport({ ratio: 1 });
    for (const answer of await answers.all()) await expect(answer).toBeInViewport({ ratio: 1 });
  });
}

/** Where a Learn card puts its question, its first answer and Lock In, rounded to the pixel. The
    first answer is measured from the question's bottom, since a longer question pushes it down. */
async function cardLayout(page: Page): Promise<number[]> {
  const box = async (el: Locator) => {
    const b = await el.boundingBox();
    if (!b) throw new Error("Not on the page.");
    return b;
  };
  const question = await box(page.getByRole("heading", { level: 2 }));
  const answer = await box(page.getByRole("group", { name: "Answers" }).getByRole("button").first());
  const lockIn = await box(page.getByRole("button", { name: "Lock In" }));
  return [question.x, question.y, question.width, answer.x, answer.width, answer.y - question.y - question.height, lockIn.x].map(
    Math.round,
  );
}

// Learn's two kinds of card, one after the other in the deck: a timeline card (n-1, at 0:18) and
// a mechanic card (Raw Steel's axe, at 0:18). Only the picture differs: the question, the answers
// and Lock In stand in the same place, so you do not look for them again on the next card.
for (const screen of SCREENS) {
  test(`on ${screen.name}, a timeline card and a mechanic card put the question and the answers in the same place`, async ({ page }) => {
    await fixedAsH2(page, screen.width, screen.height);
    await openInFight(page, "/learn/n-1");
    await expect(page.getByRole("list", { name: "Fight timeline" })).toBeVisible();
    const timeline = await cardLayout(page);
    await openInFight(page, "/learn/k-raw-axe");
    await expect(page.getByRole("img", { name: "Arena picture of the setup." })).toBeVisible();
    const mechanic = await cardLayout(page);
    for (const [k, value] of mechanic.entries()) expect(Math.abs(value - timeline[k])).toBeLessThanOrEqual(2);
  });
}

/** The boxes in the page's main part that scroll up and down inside themselves: their content is
    taller than the box (scrollHeight over clientHeight). */
const innerScrolls = (page: Page): Promise<string[]> =>
  page
    .locator("main")
    .evaluate((main) =>
      [...main.querySelectorAll("*")]
        .filter((el) => /auto|scroll/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight)
        .map((el) => `${el.tagName} ${el.textContent?.slice(0, 40)}: ${el.scrollHeight} over ${el.clientHeight}`),
    );

// Learn's longest cards, with the most to show after Lock In: a timeline card (r-24, Ecliptic
// Stampede's raidwide) and a mechanic card (Void Stardust's sprint). Nothing in the card scrolls
// inside itself, before or after Lock In: a long column or list grows down the page.
for (const screen of SCREENS) {
  for (const card of ["r-24", "k-void-sprint"]) {
    test(`on ${screen.name}, Learn's ${card} card grows down the page, with no box that scrolls inside it`, async ({ page }) => {
      await fixedAsH2(page, screen.width, screen.height);
      await openInFight(page, `/learn/${card}`);
      const answers = page.getByRole("group", { name: "Answers" }).getByRole("button");
      await expect(answers.first()).toBeVisible();
      expect(await innerScrolls(page), "before Lock In").toEqual([]);
      await answers.first().click();
      await page.getByRole("button", { name: "Lock In" }).click();
      await expect(page.getByRole("note")).toBeVisible();
      expect(await innerScrolls(page), "after Lock In").toEqual([]);
      // The page scrolls instead: the card is taller than the screen, and the footer comes after it.
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeGreaterThan(screen.height);
      const [last, footer] = [await answers.last().boundingBox(), await page.getByRole("contentinfo").boundingBox()];
      expect(last && footer && last.y + last.height <= footer.y).toBe(true);
    });
  }
}

test("on a phone, a Learn pick scrolls the picture into view, with the answers and Lock In still on the screen", async ({ page }) => {
  await fixedAsH2(page, 375, 812);
  await openInFight(page, "/learn/k-raw-axe");
  const answers = page.getByRole("group", { name: "Answers" }).getByRole("button");
  const picture = page.getByRole("figure");
  await expect(picture).not.toBeInViewport({ ratio: 1 });
  await answers.nth(2).click();
  // The scroll leaves the picture a fraction of a pixel past the screen's edge.
  await expect(picture).toBeInViewport({ ratio: 0.99 });
  await expect(page.getByRole("img", { name: "Arena picture of answer 3." })).toBeVisible();
  for (const answer of await answers.all()) await expect(answer).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: "Lock In" })).toBeInViewport({ ratio: 1 });
});

// The quick round: after each answer, the other answers fold away, and the correct answer and
// your pick are in view. On a phone both are in full view, the correct answer with its
// explanation, and every answer is on the screen when a card opens, before the picture. Beside a
// wide screen's arena the column can run past the bottom of the screen: your pick stays in full
// view, and the correct answer shows at least its name and "Correct answer."; the rest of its
// explanation is one scroll of the page away. Math.random is fixed at
// 0, so each card puts the correct answer last, and the test picks the first: the two are as far
// apart as they can be. It answers all 12 cards, mechanic and timeline cards, at each screen.
for (const screen of SCREENS) {
  test(`on ${screen.name}, the quick round shows the correct answer and your pick after each answer`, async ({ page }) => {
    await fixedAsH2(page, screen.width, screen.height);
    await openInFight(page, "/challenge");
    await page.getByRole("button", { name: "Start the Quick Round" }).click();
    const answers = page.getByRole("group", { name: "Answers" }).getByRole("button");
    for (let card = 1; card <= 12; card++) {
      await expect(page.getByText(`Card ${card} of 12`)).toBeVisible();
      if (screen.width < 1024) for (const answer of await answers.all()) await expect(answer).toBeInViewport({ ratio: 1 });
      const pick = answers.first();
      await pick.click();
      const correct = answers.filter({ hasText: "Correct answer." });
      await expect(correct.getByText("Correct answer."), `card ${card}: the correct answer`).toBeInViewport({ ratio: 1 });
      await expect(pick.getByText("Your pick"), `card ${card}: your pick`).toBeInViewport({ ratio: 1 });
      await expect(pick, `card ${card}: your whole pick`).toBeInViewport({ ratio: 1 });
      await expect(answers, `card ${card}: the other answers fold away`).toHaveCount(2);
      if (screen.width < 1024) await expect(correct, `card ${card}: the whole correct answer`).toBeInViewport({ ratio: 1 });
      await page.getByRole("button", { name: "Next", exact: true }).click();
    }
    await expect(page.getByText("Round done")).toBeVisible();
  });
}

// On a phone the mechanic's text comes after the arena and the list, so its name sits over the
// question: in view with it at the top of the page and after a scroll.
test("on a phone, Practice shows the mechanic's name over the question", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openInFight(page, "/practice/m-void/K7Q2");
  const name = page.getByText("Void Stardust into the Second Weapons", { exact: true }).first();
  const question = page.getByRole("status");
  for (const scrollY of [0, 400]) {
    await page.evaluate((y) => window.scrollTo(0, y), scrollY);
    await expect(name).toBeInViewport({ ratio: 1 });
    const nameBox = await name.boundingBox();
    const questionBox = await question.boundingBox();
    expect(nameBox && questionBox && nameBox.y + nameBox.height <= questionBox.y).toBe(true);
  }
});

// Practice's bar over the list of mechanics: its buttons stay inside its box, at any width.
for (const screen of SCREENS) {
  test(`on ${screen.name}, Practice's bar holds its buttons inside its box`, async ({ page }) => {
    await page.setViewportSize({ width: screen.width, height: screen.height });
    await openInFight(page, "/practice/m-void/K7Q2");
    const bar = page.getByText(/^Mechanic \d+ of \d+$/).locator("..");
    const box = await bar.boundingBox();
    for (const name of ["Watch in the Fight", "New Pattern"]) {
      const button = await bar.getByRole("button", { name }).boundingBox();
      expect(box && button, name).toBeTruthy();
      if (!box || !button) continue;
      expect(button.x, `${name}: its left edge`).toBeGreaterThanOrEqual(box.x);
      expect(button.x + button.width, `${name}: its right edge`).toBeLessThanOrEqual(box.x + box.width);
    }
  });
}

// The Cheat Sheet's timeline: on a phone "What you do" sits under the mechanic, on a wide screen
// in its own column. Either way each row's list is in full width view, and nothing scrolls sideways.
for (const screen of SCREENS) {
  test(`on ${screen.name}, the Cheat Sheet's timeline shows what you do with no sideways scroll`, async ({ page }) => {
    await page.setViewportSize({ width: screen.width, height: screen.height });
    await openInFight(page, "/sheet");
    const table = page.getByRole("table");
    const rows = table.getByRole("row");
    await expect(rows.nth(1)).toBeVisible();
    await expect(table.getByRole("columnheader", { name: "What you do" })).toBeVisible({ visible: screen.width >= 640 });

    // Every row at once, in the page: one call, not a few per row, so a slow browser on CI does
    // not run out of time on the long page. A list counts when the browser draws it.
    const rowLists = await table.evaluate((el) =>
      [...el.querySelectorAll("tbody tr")].map((row) =>
        [...row.querySelectorAll("ul, ol")]
          .filter((list) => list.getClientRects().length > 0 && getComputedStyle(list).visibility !== "hidden")
          .map((list) => {
            const r = list.getBoundingClientRect();
            return { left: r.left, right: r.right };
          }),
      ),
    );
    expect(rowLists.length).toBe((await rows.count()) - 1);
    for (const [i, lists] of rowLists.entries()) {
      expect(lists, `row ${i + 1}: one list in view`).toHaveLength(1);
      expect(lists[0].left >= 0 && lists[0].right <= screen.width, `row ${i + 1}: in full width view`).toBe(true);
    }

    const box = await table.evaluate((el) => {
      const scroller = el.parentElement as HTMLElement;
      return { scroll: scroller.scrollWidth, client: scroller.clientWidth };
    });
    expect(box.scroll).toBeLessThanOrEqual(box.client);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(screen.width);
  });
}

// The Role box in the header: buttons big enough for a thumb on a phone, and the box still on
// one row beside the tabs, so the header does not grow. Below 360 px the buttons stay narrower,
// so the box still fits.
for (const screen of [
  { width: 320, minWidth: 24 },
  { width: 375, minWidth: 32 },
  { width: 1280, minWidth: 32 },
]) {
  test(`at ${screen.width} px, the Role box's buttons are easy to tap and sit beside the tabs`, async ({ page }) => {
    await page.setViewportSize({ width: screen.width, height: 800 });
    await openInFight(page, "/practice/m-raw-axe/WMSH");
    const box = page.getByRole("group", { name: "Role" });
    const buttons = box.getByRole("radio");
    await expect(buttons).toHaveCount(6);
    for (const b of await buttons.all()) {
      const r = await b.boundingBox();
      expect(r?.height).toBeGreaterThanOrEqual(28);
      expect(r?.width).toBeGreaterThanOrEqual(screen.minWidth);
    }

    // The tabs: links on a wide screen, one button on a narrow one.
    const tabs = page
      .getByRole("navigation", { name: "Tabs" })
      .or(page.getByRole("button", { name: /^Tabs\./ }))
      .filter({ visible: true });
    await expect(tabs).toBeVisible();
    const [role, tab] = [await box.boundingBox(), await tabs.boundingBox()];
    if (!role || !tab) throw new Error("no Role box or tabs");
    // On one row: each one's top is above the other's bottom.
    expect(role.y).toBeLessThan(tab.y + tab.height);
    expect(tab.y).toBeLessThan(role.y + role.height);
    // As tall as before the buttons grew (40.8 px): the box gave up its spare padding.
    expect(role.height).toBeLessThanOrEqual(42);
  });
}

test("your own mark has a white glow with a thin dark edge, unlike the others", async ({ page }) => {
  await openInFight(page, "/practice/m-raw-axe/WMSH");
  // The arena's pieces have no role: your mark is the one with its glow under it.
  const looks = await arenaOf(page)
    .locator(".start")
    .first()
    .evaluate((g) =>
      [".youedge", ".youglow"].map((c) => {
        const el = g.querySelector(c);
        if (!el) return null;
        const s = getComputedStyle(el);
        return { fill: s.fill, stroke: s.stroke, width: Number.parseFloat(s.strokeWidth), opacity: Number(s.opacity) };
      }),
    );
  const [edge, glow] = looks;
  if (!edge || !glow) throw new Error("no glow on your mark");
  const white = /rgb\(255, 255, 255\)|oklch\(1 0 0\)/;
  expect(glow.stroke).toMatch(white);
  expect(edge.stroke).not.toMatch(white);
  expect(edge.stroke).not.toBe("none");
  // The edge is wider than the glow, so a thin dark line shows past it.
  expect(edge.width).toBeGreaterThan(glow.width);
  for (const look of looks) {
    expect(look?.fill).toBe("none");
    expect(look?.opacity).toBe(1);
  }
});
