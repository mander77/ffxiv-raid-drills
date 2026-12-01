import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, assert, beforeEach, test, vi } from "vitest";
import { ShareButton } from "../../src/components/ShareButton";
import { ThemeProvider } from "../../src/components/ThemeProvider";
import { Toasts } from "../../src/components/Toasts";

beforeEach(() => {
  // A desktop browser: no share sheet, so the link goes to the clipboard.
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
  Object.defineProperty(navigator, "clipboard", { value: { writeText: vi.fn(async () => {}) }, configurable: true });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

test("copies the address and says so in a toast", async () => {
  render(
    <ThemeProvider>
      <ShareButton />
      <Toasts />
    </ThemeProvider>,
  );
  // TS note: act() lets React finish its work (here, the click and the copy) before the checks.
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Share" }));
  });
  // The toast arrives once the Toaster and sonner have loaded.
  assert.ok(await screen.findByText("Link copied"));
  assert.ok(screen.getByRole("button", { name: "Share" }), "the button keeps its name");
});
