// The Home page, on the made-up test fight. M11S's own Home is in
// test/data/fights/m11s/pages.test.tsx.
import { screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { assert, test } from "vitest";
import { ChallengeTabIcon, CheatSheetTabIcon, LearnTabIcon, PracticeTabIcon, WatchTabIcon } from "../../src/components/icons";
import { HomePage } from "../../src/pages/HomePage";
import { useRoleStore } from "../../src/stores/role";
import { TEST_FIGHT } from "../fixtures/testFight";
import { drawsIcon, render } from "../render";

test("Home links to the tabs that exist, in order, and leaves your role to the header", () => {
  useRoleStore.setState({ role: "H2" });
  render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  );
  const cards = screen.getAllByRole("listitem").map((li) => within(li).getByRole("link").getAttribute("href"));
  assert.deepEqual(cards, ["/watch", "/learn", "/practice", "/challenge", "/sheet"]);
  assert.equal(screen.getByRole("heading", { level: 1 }).textContent, "Home", "the page's one <h1>, for a screen reader");
  assert.isNull(screen.queryByText(/Your role is/), "the header's Role box shows your role, not Home");
  assert.ok(screen.getByText("Your progress stays in this browser."));
  assert.ok(screen.getByRole("img", { name: TEST_FIGHT.hero.label }), "the fight's hero picture");
  assert.ok(screen.getByRole("img", { name: /My character/ }));
  assert.ok(screen.getByText("Practice fights you already studied, without being in the game."));
  assert.ok(screen.getByText(/does not teach a fight from scratch/));
  // Every job type has drills, so no "only for now" follows.
  assert.match(screen.getByText(/named at the top/).textContent ?? "", /named at the top\.\s*$/);
  const strat = screen.getByRole("link", { name: "wtfdig strat" });
  assert.equal(strat.getAttribute("target"), "_blank");
  assert.equal(strat.getAttribute("href"), TEST_FIGHT.links.guide, "the fight's own guide");
  assert.ok(screen.getByText("Today: TEST tanks, healers, melee and ranged. Coming later: more fights."));
});

test("each Start Here card shows its own tab's icon, hidden from screen readers", () => {
  render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  );
  const cards = screen.getAllByRole("listitem");
  const icons = [WatchTabIcon, LearnTabIcon, PracticeTabIcon, ChallengeTabIcon, CheatSheetTabIcon];
  assert.lengthOf(cards, icons.length);
  cards.forEach((li, i) => {
    const icon = li.querySelector("svg");
    assert.equal(icon?.getAttribute("aria-hidden"), "true");
    assert.isTrue(drawsIcon(icon, icons[i]), `card ${i + 1}`);
  });
  // The card's link is still named by its text alone.
  assert.ok(screen.getByRole("link", { name: /^1\s*Watch/ }));
});
