import { act, render, screen } from "@testing-library/react";
import { assert, beforeEach, test, vi } from "vitest";
import { ThemeProvider } from "../../src/components/ThemeProvider";
import { Toasts } from "../../src/components/Toasts";
import { toastSuccess, useToastStore } from "../../src/stores/toast";

beforeEach(() => {
  useToastStore.setState({ wanted: false });
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
  return () => vi.unstubAllGlobals();
});

test("draws nothing until the first toast", () => {
  const { container } = render(
    <ThemeProvider>
      <Toasts />
    </ThemeProvider>,
  );
  assert.equal(container.innerHTML, "");
  assert.isNull(screen.queryByRole("region"));
});

test("draws the Toaster with the first toast, and shows that toast", async () => {
  render(
    <ThemeProvider>
      <Toasts />
    </ThemeProvider>,
  );
  await act(() => toastSuccess("Saved"));
  assert.ok(await screen.findByText("Saved"));
});
