// Accessibility in every browser: each tab has its own title, Share sends it, and a focused control
// still shows its outline in forced colours (Windows High Contrast), where the ring is dropped.
import { expect, test } from "@playwright/test";
import { TABS } from "../src/lib/tabs";
import { openInFight } from "./fight";

test("each tab has its own title, which names the tab and the site", async ({ page }) => {
  await page.goto("/");
  const titles = new Set<string>();
  for (const t of TABS) {
    await page.getByRole("navigation", { name: "Tabs" }).getByRole("link", { name: t.label, exact: true }).click();
    await expect(page).toHaveTitle(new RegExp(`${t.label} – M11S – FFXIV Raid Drills$`));
    titles.add(await page.title());
  }
  expect(titles.size).toBe(TABS.length);
});

test("Share sends the page's title with the link", async ({ page }) => {
  // A touch screen with a share sheet, which records what it was given.
  await page.addInitScript(() => {
    const media = window.matchMedia.bind(window);
    window.matchMedia = (q: string) => (q === "(pointer: coarse)" ? ({ matches: true } as MediaQueryList) : media(q));
    Object.defineProperty(navigator, "share", {
      value: async (data: ShareData) => {
        (window as unknown as { shared: ShareData }).shared = data;
      },
    });
  });
  await openInFight(page, "/practice/m-raw-axe/55R2");
  await expect(page).toHaveTitle("Raw Steel Trophy: Axe – Practice – M11S – FFXIV Raid Drills");
  await page.getByRole("button", { name: "Share" }).click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { shared?: ShareData }).shared))
    .toEqual({ title: "Raw Steel Trophy: Axe – Practice – M11S – FFXIV Raid Drills", url: page.url() });
});

test.describe("in forced colours", () => {
  test.use({ forcedColors: "active" });

  test("a focused control keeps an outline", async ({ page, browserName }) => {
    // On a phone the tabs are one button, which draws its focus as a ring. The keyboard moves
    // focus to it, so :focus-visible applies. WebKit follows the computer's keyboard setting: on
    // macOS, Tab skips buttons and links unless the user turned that on, but Alt+Tab (Option+Tab)
    // reaches every control on every OS.
    const next = browserName === "webkit" ? "Alt+Tab" : "Tab";
    await page.setViewportSize({ width: 375, height: 812 });
    await openInFight(page, "/learn");
    const tabs = page.getByRole("button", { name: "Tabs. You are on Learn" });
    for (let n = 0; n < 10 && !(await tabs.evaluate((el) => el === document.activeElement)); n++) await page.keyboard.press(next);
    await expect(tabs).toBeFocused();
    const outline = await tabs.evaluate((el) => {
      const s = getComputedStyle(el);
      return { style: s.outlineStyle, width: Number.parseFloat(s.outlineWidth) };
    });
    expect(outline.style).not.toBe("none");
    expect(outline.width).toBeGreaterThan(0);
  });
});
