// PageTitle: the document's title for the page on screen.
import { assert, test } from "vitest";
import { PageTitle } from "../../src/components/PageTitle";
import { FIGHTS } from "../../src/data/fights";
import { FightContext } from "../../src/lib/fightScope";
import { renderAt } from "../render";

const M11S = { fight: FIGHTS[0], base: "" };

test("a tab's page: the detail, the tab, the fight, then the site", () => {
  renderAt(
    "/practice/m-raw-axe/55R2",
    <FightContext value={M11S}>
      <PageTitle detail="Raw Steel Trophy: Axe" />
    </FightContext>,
  );
  assert.equal(document.title, "Raw Steel Trophy: Axe – Practice – M11S – FFXIV Raid Drills");
});

test("with no detail, the title starts with the tab", () => {
  renderAt(
    "/m11s/sheet",
    <FightContext value={M11S}>
      <PageTitle />
    </FightContext>,
  );
  assert.equal(document.title, "Cheat Sheet – M11S – FFXIV Raid Drills");
});
