// PageTitle: the document's title for the page on screen.
import { screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { PageTitle } from "../../src/components/PageTitle";
import { FightContext } from "../../src/lib/fightScope";
import { TEST_ENTRY } from "../fixtures/testFight";
import { renderAt } from "../render";

const TEST = { fight: TEST_ENTRY, base: "" };

test("a tab's page: the detail, the tab, the fight, then the site", () => {
  renderAt(
    "/practice/t-spread/55R2",
    <FightContext value={TEST}>
      <PageTitle detail="Test Spread" />
    </FightContext>,
  );
  assert.equal(document.title, "Test Spread – Practice – TEST – FFXIV Raid Drills");
});

test("with no detail, the title starts with the tab", () => {
  renderAt(
    "/sheet",
    <FightContext value={TEST}>
      <PageTitle />
    </FightContext>,
  );
  assert.equal(document.title, "Cheat Sheet – TEST – FFXIV Raid Drills");
});

test("the page's one heading of level 1 is the tab's name, for a screen reader", () => {
  renderAt(
    "/practice/t-spread/55R2",
    <FightContext value={TEST}>
      <PageTitle detail="Test Spread" />
    </FightContext>,
  );
  assert.equal(screen.getByRole("heading", { level: 1 }).textContent, "Practice");
});
