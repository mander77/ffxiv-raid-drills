// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, assert, test } from "vitest";
import { HomePage } from "../../src/pages/HomePage";
import { useSlotStore } from "../../src/stores/slot";

afterEach(cleanup);

test("Home links to the tabs that exist, in order, and shows your slot", () => {
  useSlotStore.setState({ slot: "H2" });
  render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  );
  const cards = screen.getAllByRole("listitem").map((li) => li.querySelector("a")?.getAttribute("href"));
  assert.deepEqual(cards, ["/learn", "/practice", "/timeline", "/pressure", "/sheet"]);
  assert.match(screen.getByText(/You are set as/).textContent ?? "", /You are set as H2./);
  assert.ok(screen.getByRole("img", { name: /your spot is the green area/ }));
  assert.ok(screen.getByRole("img", { name: /My character/ }));
  assert.ok(screen.getByText("Practice fights you already studied, without being in the game."));
  assert.ok(screen.getByText(/does not teach a fight from scratch/));
  // Every role has drills, so no "only for now" follows.
  assert.match(screen.getByText(/named at the top/).textContent ?? "", /named at the top\.\s*$/);
  assert.equal(screen.getByRole("link", { name: "wtfdig strat" }).getAttribute("target"), "_blank");
  assert.ok(screen.getByText("Today: M11S tanks, healers, melee and ranged. Coming later: more fights."));
});
