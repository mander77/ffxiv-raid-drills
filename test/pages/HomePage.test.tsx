import { screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { assert, test } from "vitest";
import { HomePage } from "../../src/pages/HomePage";
import { useSlotStore } from "../../src/stores/slot";
import { render } from "../render";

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

test("each Start Here card shows its own tab's icon, hidden from screen readers", () => {
  render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  );
  const icons = screen.getAllByRole("listitem").map((li) => {
    const icon = li.querySelector("svg[class*='lucide-']");
    assert.equal(icon?.getAttribute("aria-hidden"), "true");
    return [...(icon?.classList ?? [])].find((c) => c.startsWith("lucide-") && c !== "lucide-icon");
  });
  assert.deepEqual(icons, [
    "lucide-message-circle-question-mark",
    "lucide-footprints",
    "lucide-list-video",
    "lucide-swords",
    "lucide-clipboard-list",
  ]);
  // The card's link is still named by its text alone.
  assert.ok(screen.getByRole("link", { name: /^1\s*Learn/ }));
});
