import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { assert, test } from "vitest";
import { HomePage } from "../../src/pages/HomePage";
import { useSlotStore } from "../../src/stores/slot";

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

test("each Start Here card has a faded sketch of its tab, hidden from screen readers", () => {
  render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  );
  const sketches = screen.getAllByRole("listitem").map((li) => {
    const sketch = li.querySelector("[aria-hidden='true']");
    assert.ok(sketch, "the card has a sketch");
    return sketch;
  });
  // Learn, Practice and Pressure each draw one arena picture; Timeline draws the casts coming up,
  // with no arena; the Cheat Sheet draws a page of pictures.
  assert.deepEqual(
    sketches.map((s) => s.querySelectorAll("svg.arena").length),
    [1, 1, 0, 1, 6],
  );
  // Practice shows the pointer that clicks a spot.
  assert.ok(sketches[1]?.querySelector("svg.lucide-mouse-pointer-2"));
  // The card's link is still named by its text alone.
  assert.ok(screen.getByRole("link", { name: /^1\s*Learn/ }));
});
