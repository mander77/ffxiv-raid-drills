import { fireEvent, render } from "@testing-library/react";
import { assert, test, vi } from "vitest";
import { useWindowKeydown } from "../../src/hooks/useWindowKeydown";

function Keys({ onKey }: { onKey: (key: string) => void }) {
  useWindowKeydown((e) => onKey(e.key));
  return null;
}

test("a key on the page reaches the latest handler", () => {
  const first = vi.fn();
  const latest = vi.fn();
  const { rerender } = render(<Keys onKey={first} />);
  rerender(<Keys onKey={latest} />);
  fireEvent.keyDown(document.body, { key: "Enter" });
  assert.equal(first.mock.calls.length, 0);
  assert.deepEqual(latest.mock.calls, [["Enter"]]);
});

test("the listener goes with the component", () => {
  const onKey = vi.fn();
  const { unmount } = render(<Keys onKey={onKey} />);
  unmount();
  fireEvent.keyDown(window, { key: "Enter" });
  assert.equal(onKey.mock.calls.length, 0);
});
