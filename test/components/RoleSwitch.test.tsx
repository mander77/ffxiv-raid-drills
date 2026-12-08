import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, beforeEach, test } from "vitest";
import { RoleSwitch } from "../../src/components/RoleSwitch";
import { TooltipProvider } from "../../src/components/ui/tooltip";
import { useRoleStore } from "../../src/stores/role";

beforeEach(() => useRoleStore.setState({ role: "H1" }));
function draw(): void {
  render(
    <TooltipProvider>
      <RoleSwitch />
    </TooltipProvider>,
  );
}

test("one Role box holds the job type and the light party that make your role", () => {
  draw();
  const box = screen.getByRole("group", { name: "Role" });
  assert.ok(within(box).getByRole("radiogroup", { name: "Job Type" }));
  assert.ok(within(box).getByRole("radiogroup", { name: "Light Party" }));
});

test("shows every job type, with Healer picked and the others available", () => {
  draw();
  const jobTypes = screen.getByRole("radiogroup", { name: "Job Type" });
  const healer = screen.getByRole("radio", { name: "Healer" });
  assert.ok(jobTypes.contains(healer));
  assert.equal(healer.getAttribute("aria-checked"), "true");
  for (const name of ["Tank", "Melee", "Ranged"])
    assert.notEqual(screen.getByRole("radio", { name }).getAttribute("aria-disabled"), "true");
});

test("Melee switches your role to the melee of your light party", async () => {
  draw();
  const user = userEvent.setup();
  await user.click(screen.getByRole("radio", { name: "2" }));
  await user.click(screen.getByRole("radio", { name: "Melee" }));
  assert.equal(useRoleStore.getState().role, "M2");
  await user.click(screen.getByRole("radio", { name: "Tank" }));
  assert.equal(useRoleStore.getState().role, "OT");
  await user.click(screen.getByRole("radio", { name: "Healer" }));
  assert.equal(useRoleStore.getState().role, "H2");
});

test("Light party 2 switches your role to H2", async () => {
  draw();
  const user = userEvent.setup();
  await user.click(screen.getByRole("radio", { name: "2" }));
  assert.equal(useRoleStore.getState().role, "H2");
  assert.equal(screen.getByRole("radio", { name: "2" }).getAttribute("aria-checked"), "true");
  // A second click on the picked group keeps it.
  await user.click(screen.getByRole("radio", { name: "2" }));
  assert.equal(useRoleStore.getState().role, "H2");
});
