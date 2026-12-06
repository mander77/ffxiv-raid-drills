// ThemeProvider: light and dark mode, kept in the browser, on the page's <html>.
import { act, render, screen } from "@testing-library/react";
import { afterEach, assert, beforeEach, test, vi } from "vitest";
import { ThemeProvider } from "../../src/components/ThemeProvider";
import { useTheme } from "../../src/hooks/useTheme";
import type { ThemeState } from "../../src/lib/theme";

/** A computer set to light or dark mode. */
function systemMode(dark: boolean): void {
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: q.includes("dark") && dark,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

/** The setter of the last Mode drawn, for the test to call. */
let setTheme: ThemeState["setTheme"] = () => {};

/** Shows the mode you picked and the mode on screen. */
function Mode() {
  const t = useTheme();
  setTheme = t.setTheme;
  return <p>{`${t.theme} ${t.resolved}`}</p>;
}

const drawMode = () =>
  render(
    <ThemeProvider>
      <Mode />
    </ThemeProvider>,
  );

beforeEach(() => {
  localStorage.clear();
  document.documentElement.className = "";
});
afterEach(() => {
  vi.unstubAllGlobals();
});

test("with nothing saved it follows the computer, and puts the mode on <html>", () => {
  systemMode(true);
  drawMode();
  assert.ok(screen.getByText("system dark"));
  assert.isTrue(document.documentElement.classList.contains("dark"));
});

test("a pick is saved, and a new page starts with it", () => {
  systemMode(false);
  const { unmount } = drawMode();
  act(() => setTheme("dark"));
  assert.ok(screen.getByText("dark dark"));
  assert.isTrue(document.documentElement.classList.contains("dark"));
  assert.isFalse(document.documentElement.classList.contains("light"));
  unmount();
  drawMode();
  assert.ok(screen.getByText("dark dark"));
});
