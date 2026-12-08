import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, beforeEach, test } from "vitest";
import { SlotSwitch } from "../../src/components/SlotSwitch";
import { TooltipProvider } from "../../src/components/ui/tooltip";
import { useSlotStore } from "../../src/stores/slot";

beforeEach(() => useSlotStore.setState({ slot: "H1" }));
function draw(): void {
  render(
    <TooltipProvider>
      <SlotSwitch />
    </TooltipProvider>,
  );
}

test("one Role box shows your role, and holds the job type and the light party that make it", () => {
  draw();
  const box = screen.getByRole("group", { name: "Role H1" });
  assert.ok(within(box).getByRole("radiogroup", { name: "Job Type" }));
  assert.ok(within(box).getByRole("radiogroup", { name: "Light Party" }));
});

test("shows every job type, with Healer picked and the others available", () => {
  draw();
  const roles = screen.getByRole("radiogroup", { name: "Job Type" });
  const healer = screen.getByRole("radio", { name: "Healer" });
  assert.ok(roles.contains(healer));
  assert.equal(healer.getAttribute("aria-checked"), "true");
  for (const name of ["Tank", "Melee", "Ranged"])
    assert.notEqual(screen.getByRole("radio", { name }).getAttribute("aria-disabled"), "true");
});

test("Melee switches your role to the melee of your light party", async () => {
  draw();
  const user = userEvent.setup();
  await user.click(screen.getByRole("radio", { name: "2" }));
  await user.click(screen.getByRole("radio", { name: "Melee" }));
  assert.equal(useSlotStore.getState().slot, "M2");
  await user.click(screen.getByRole("radio", { name: "Tank" }));
  assert.equal(useSlotStore.getState().slot, "OT");
  await user.click(screen.getByRole("radio", { name: "Healer" }));
  assert.equal(useSlotStore.getState().slot, "H2");
  assert.ok(screen.getByRole("group", { name: "Role H2" }), "the box shows the new role");
});

test("Light party 2 switches your role to H2", async () => {
  draw();
  const user = userEvent.setup();
  await user.click(screen.getByRole("radio", { name: "2" }));
  assert.equal(useSlotStore.getState().slot, "H2");
  assert.equal(screen.getByRole("radio", { name: "2" }).getAttribute("aria-checked"), "true");
  // A second click on the picked group keeps it.
  await user.click(screen.getByRole("radio", { name: "2" }));
  assert.equal(useSlotStore.getState().slot, "H2");
  assert.ok(screen.getByRole("group", { name: "Role H2" }), "the box shows the new role");
});
