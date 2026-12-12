// FightSettings: the Settings button and its sheet of pattern picks, on the made-up test fight with
// no picks and with a few picks of this file's own. M11S's own picks are in
// test/data/fights/m11s/components.test.tsx.
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, test, vi } from "vitest";
import { FightSettings } from "../../../src/components/fight/FightSettings";
import { TooltipProvider } from "../../../src/components/ui/tooltip";
import { cleanChoices } from "../../../src/lib/fightBuild";
import { useRoleStore } from "../../../src/stores/role";
import type { ChoiceRow, Choices, FightData } from "../../../src/types";
import { TEST_FIGHT } from "../../fixtures/testFight";
import { render } from "../../render";

/** The picks of PICKS_FIGHT: a plain pick, a pick only healers see, and an order. */
const ROWS: readonly ChoiceRow[] = [
  {
    key: "side",
    label: "Test side",
    options: [
      ["east", "East"],
      ["west", "West"],
    ],
  },
  {
    key: "heal",
    label: "Healer test pick",
    options: [
      ["near", "Near"],
      ["far", "Far"],
    ],
    jobTypes: ["Healer"],
  },
  {
    key: "order",
    label: "Test order",
    options: ["a-b-c", "a-c-b", "b-a-c", "b-c-a", "c-a-b", "c-b-a"].map((o) => [o, o] as const),
    order: [
      ["a", "Alpha"],
      ["b", "Beta"],
      ["c", "Gamma"],
    ],
  },
];
const RANDOM: Choices = { side: "random", heal: "random", order: "random" };

/** The test fight with the picks above. */
const PICKS_FIGHT: FightData = {
  ...TEST_FIGHT,
  fullFight: { ...TEST_FIGHT.fullFight, random: RANDOM, rows: ROWS, clean: (x) => cleanChoices(ROWS, RANDOM, x) },
};

/** The test fight with no picks. */
const NO_PICKS_FIGHT: FightData = {
  ...TEST_FIGHT,
  fullFight: { ...TEST_FIGHT.fullFight, random: {}, rows: [], help: "This fight has no picks.", clean: () => ({}) },
};

/** Draw in PICKS_FIGHT, inside the TooltipProvider the app puts around every page. */
const withPicks = { wrapper: TooltipProvider, fight: PICKS_FIGHT };

/** Open the Settings sheet with its button. */
async function openSettings(): Promise<void> {
  await userEvent.setup().click(screen.getByRole("button", { name: "Settings" }));
}

test("Settings is a sheet: its button opens it, and Done closes it and gives the focus back", async () => {
  render(<FightSettings code="K7Q2" choices={TEST_FIGHT.fullFight.random} onChange={() => {}} />, { wrapper: TooltipProvider });
  await openSettings();
  assert.ok(screen.getByRole("dialog", { name: "Fight pattern" }));
  await userEvent.setup().click(screen.getByRole("button", { name: "Done" }));
  assert.isNull(screen.queryByRole("dialog"));
  assert.equal(document.activeElement, screen.getByRole("button", { name: "Settings" }));
});

test("Settings for a fight with no picks: its code and help, and nothing to set", async () => {
  render(<FightSettings code="K7Q2" choices={{}} onChange={() => {}} />, { wrapper: TooltipProvider, fight: NO_PICKS_FIGHT });
  await openSettings();
  assert.ok(screen.getByText("Fight K7Q2. This fight has no picks."));
  assert.isNull(screen.queryByRole("radiogroup"));
  assert.isNull(screen.queryByRole("button", { name: "Set All to Random" }));
});

test("Settings: a pick and Set all to Random", async () => {
  useRoleStore.setState({ role: "H1" });
  const onChange = vi.fn<(c: Choices) => void>();
  render(<FightSettings code="K7Q2" choices={{ ...RANDOM, side: "east" }} onChange={onChange} />, withPicks);
  await openSettings();
  const user = userEvent.setup();
  await user.click(within(screen.getByRole("radiogroup", { name: "Healer test pick" })).getByRole("radio", { name: "Far" }));
  assert.equal(onChange.mock.calls[0][0].heal, "far");
  assert.equal(onChange.mock.calls[0][0].side, "east", "the other picks stay");
  await user.click(screen.getByRole("button", { name: "Set All to Random" }));
  assert.deepEqual(onChange.mock.calls[1][0], RANDOM);
});

test("Settings: a pick for one job type shows only to that job type", async () => {
  useRoleStore.setState({ role: "M1" });
  render(<FightSettings code="K7Q2" choices={RANDOM} onChange={() => {}} />, withPicks);
  await openSettings();
  assert.isNull(screen.queryByRole("radiogroup", { name: "Healer test pick" }));
  assert.ok(screen.getByRole("radiogroup", { name: "Test side" }));
  cleanup();
  useRoleStore.setState({ role: "H1" });
  render(<FightSettings code="K7Q2" choices={RANDOM} onChange={() => {}} />, withPicks);
  await openSettings();
  assert.ok(screen.getByRole("radiogroup", { name: "Healer test pick" }));
});

test("Settings: an order moves with the arrow keys", async () => {
  const onChange = vi.fn<(c: Choices) => void>();
  render(<FightSettings code="K7Q2" choices={{ ...RANDOM, order: "a-b-c" }} onChange={onChange} />, withPicks);
  await openSettings();
  const card = screen.getByRole("listitem", { name: "Alpha, number 1" });
  card.focus();
  await userEvent.setup().keyboard("{ArrowRight}");
  assert.equal(onChange.mock.calls[0][0].order, "b-a-c");
});

test("Settings: on Random, the order cards show ? and do not move", async () => {
  render(<FightSettings code="K7Q2" choices={RANDOM} onChange={() => {}} />, withPicks);
  await openSettings();
  const cards = within(screen.getByRole("list", { name: "Test order: random" })).getAllByRole("listitem");
  assert.deepEqual(
    cards.map((c) => c.getAttribute("aria-label")),
    ["Alpha, order random", "Beta, order random", "Gamma, order random"],
  );
  for (const c of cards) {
    assert.include(c.textContent, "?");
    assert.isNull(c.getAttribute("tabindex"), "a card on Random takes no focus");
  }
});
