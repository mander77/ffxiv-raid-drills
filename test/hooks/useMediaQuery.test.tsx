// useMediaQuery: true while the screen matches a CSS media query.
import { act, render, screen } from "@testing-library/react";
import { afterEach, assert, test, vi } from "vitest";
import { useMediaQuery } from "../../src/hooks/useMediaQuery";

afterEach(() => {
  vi.unstubAllGlobals();
});

function Query() {
  return <p>{useMediaQuery("(min-width: 48rem)") ? "match" : "no match"}</p>;
}

test("it reads the query, and draws again when the screen changes", () => {
  let matches = false;
  let onChange = () => {};
  vi.stubGlobal("matchMedia", () => ({
    get matches() {
      return matches;
    },
    addEventListener: (_: string, fn: () => void) => {
      onChange = fn;
    },
    removeEventListener: () => {},
  }));
  render(<Query />);
  assert.ok(screen.getByText("no match"));
  matches = true;
  act(() => onChange());
  assert.ok(screen.getByText("match"));
});

test("it stops listening when the component goes", () => {
  const remove = vi.fn();
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: remove }));
  render(<Query />).unmount();
  assert.equal(remove.mock.calls.length, 1);
});
