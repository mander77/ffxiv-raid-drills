import { render, screen } from "@testing-library/react";
import { afterEach, assert, test, vi } from "vitest";
import { useIsWide, WIDE_QUERY } from "../../src/hooks/useIsWide";

afterEach(() => {
  vi.unstubAllGlobals();
});

function Width() {
  return <p>{useIsWide() ? "wide" : "narrow"}</p>;
}

/** A browser whose screen is this many rem wide. */
function screenOf(rem: number): void {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === WIDE_QUERY && rem >= 64,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

test("the wide layouts start at Tailwind's lg breakpoint, 64rem", () => {
  assert.equal(WIDE_QUERY, "(min-width: 64rem)");
  screenOf(64);
  render(<Width />);
  assert.ok(screen.getByText("wide"));
});

test("below lg the screen is narrow", () => {
  screenOf(63);
  render(<Width />);
  assert.ok(screen.getByText("narrow"));
});

test("it subscribes once, not again on every draw", () => {
  const add = vi.fn();
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: add, removeEventListener: () => {} }));
  const { rerender } = render(<Width />);
  rerender(<Width />);
  rerender(<Width />);
  assert.equal(add.mock.calls.length, 1);
});
