import { act, render, screen } from "@testing-library/react";
import { afterEach, assert, test, vi } from "vitest";
import { useFitsScreen } from "../../src/hooks/useFitsScreen";

afterEach(() => {
  vi.restoreAllMocks();
});

function Box() {
  const [ref, fits] = useFitsScreen<HTMLDivElement>(100);
  return (
    <div ref={ref} data-testid="box">
      {fits ? "fits" : "too tall"}
    </div>
  );
}

test("an element fits while it is no taller than the screen, less the room kept under it", () => {
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(500);
  Object.defineProperty(window, "innerHeight", { configurable: true, value: 600 });
  render(<Box />);
  // 600 - 100 = 500: just fits.
  assert.equal(screen.getByTestId("box").textContent, "fits");
  // A phone turned on its side: the screen is shorter.
  Object.defineProperty(window, "innerHeight", { configurable: true, value: 599 });
  act(() => {
    window.dispatchEvent(new Event("resize"));
  });
  assert.equal(screen.getByTestId("box").textContent, "too tall");
});
