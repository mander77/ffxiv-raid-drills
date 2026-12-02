// useScrollToTopOnNewTab: a new tab starts at the top of the page.
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link } from "react-router";
import { afterEach, assert, test, vi } from "vitest";
import { useScrollToTopOnNewTab } from "../../src/hooks/useScrollToTopOnNewTab";
import { renderAt } from "../render";

afterEach(() => {
  vi.restoreAllMocks();
});

function Page() {
  useScrollToTopOnNewTab();
  return (
    <>
      <Link to="/learn/k-two">Next card</Link>
      <Link to="/practice">Practice</Link>
    </>
  );
}

test("another card of the same tab keeps the scroll; a new tab goes to the top", async () => {
  const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  renderAt("/learn/k-one", <Page />);
  scroll.mockClear();
  const user = userEvent.setup();
  await user.click(screen.getByRole("link", { name: "Next card" }));
  assert.equal(scroll.mock.calls.length, 0);
  await user.click(screen.getByRole("link", { name: "Practice" }));
  assert.deepEqual(scroll.mock.calls, [[0, 0]]);
});
