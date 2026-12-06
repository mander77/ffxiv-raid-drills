// useTheme: the light or dark mode, inside ThemeProvider.
import { render, screen } from "@testing-library/react";
import { afterEach, assert, test, vi } from "vitest";
import { ThemeProvider } from "../../src/components/ThemeProvider";
import { useTheme } from "../../src/hooks/useTheme";
import { stubMatchMedia } from "../render";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function Mode() {
  return <p>{useTheme().resolved}</p>;
}

test("inside ThemeProvider it gives the mode on screen", () => {
  stubMatchMedia();
  render(
    <ThemeProvider>
      <Mode />
    </ThemeProvider>,
  );
  assert.ok(screen.getByText("light"));
});

test("outside ThemeProvider it fails, and says why", () => {
  // React reports the error to the console too; keep the test output clean.
  vi.spyOn(console, "error").mockImplementation(() => {});
  assert.throws(() => render(<Mode />), "useTheme must be used inside ThemeProvider");
});
