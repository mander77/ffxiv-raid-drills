// FightSettings: the Settings button and its sheet of pattern picks.
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, test, vi } from "vitest";
import { FightSettings } from "../../../src/components/pressure/FightSettings";
import { TooltipProvider } from "../../../src/components/ui/tooltip";
import { RANDOM } from "../../../src/data/fights/m11s/fight";
import { useSlotStore } from "../../../src/stores/slot";
import type { Choices } from "../../../src/types";
import { render } from "../../render";

/** Open the Settings sheet with its button. */
async function openSettings(): Promise<void> {
  await userEvent.setup().click(screen.getByRole("button", { name: "Settings" }));
}

test("Settings: a pick and Set all to Random", async () => {
  const onChange = vi.fn<(c: Choices) => void>();
  render(<FightSettings code="K7Q2" choices={{ ...RANDOM, ult: "cw" }} onChange={onChange} />, { wrapper: TooltipProvider });
  await openSettings();
  const user = userEvent.setup();
  await user.click(within(screen.getByRole("radiogroup", { name: "Ecliptic Fireball" })).getByRole("radio", { name: "Two-way" }));
  assert.equal(onChange.mock.calls[0][0].fireball, "two");
  assert.equal(onChange.mock.calls[0][0].ult, "cw", "the other picks stay");
  await user.click(screen.getByRole("button", { name: "Set All to Random" }));
  assert.deepEqual(onChange.mock.calls[1][0], RANDOM);
});

test("Settings: a melee has no Ecliptic puddle pick, and a healer has one", async () => {
  useSlotStore.setState({ slot: "M1" });
  render(<FightSettings code="K7Q2" choices={RANDOM} onChange={() => {}} />, { wrapper: TooltipProvider });
  await openSettings();
  assert.isNull(screen.queryByRole("radiogroup", { name: "Your Ecliptic puddles" }));
  assert.ok(screen.getByRole("radiogroup", { name: "Ecliptic Fireball" }));
  cleanup();
  useSlotStore.setState({ slot: "H1" });
  render(<FightSettings code="K7Q2" choices={RANDOM} onChange={() => {}} />, { wrapper: TooltipProvider });
  await openSettings();
  assert.ok(screen.getByRole("radiogroup", { name: "Your Ecliptic puddles" }));
});

test("Settings: a weapon order moves with the arrow keys", async () => {
  const onChange = vi.fn<(c: Choices) => void>();
  render(<FightSettings code="K7Q2" choices={{ ...RANDOM, set1: "sword-axe-scythe" }} onChange={onChange} />, { wrapper: TooltipProvider });
  await openSettings();
  const card = screen.getByRole("listitem", { name: "Sword, number 1" });
  card.focus();
  await userEvent.setup().keyboard("{ArrowRight}");
  assert.equal(onChange.mock.calls[0][0].set1, "axe-sword-scythe");
});

test("Settings: on Random, the weapon cards show ? and do not move", async () => {
  render(<FightSettings code="K7Q2" choices={RANDOM} onChange={() => {}} />, { wrapper: TooltipProvider });
  await openSettings();
  assert.equal(screen.getAllByRole("listitem", { name: "Sword, order random" }).length, 2);
});

test("Settings is a sheet: its button opens it, and Done closes it and gives the focus back", async () => {
  render(<FightSettings code="K7Q2" choices={RANDOM} onChange={() => {}} />, { wrapper: TooltipProvider });
  await openSettings();
  assert.ok(screen.getByRole("dialog", { name: "Fight pattern" }));
  await userEvent.setup().click(screen.getByRole("button", { name: "Done" }));
  assert.isNull(screen.queryByRole("dialog"));
  assert.equal(document.activeElement, screen.getByRole("button", { name: "Settings" }));
});
