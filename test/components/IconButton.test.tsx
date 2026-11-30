// IconButton: a button with only an icon, named for screen readers.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, test, vi } from "vitest";
import { IconButton } from "../../src/components/IconButton";
import { ResetIcon } from "../../src/components/icons";
import { TooltipProvider } from "../../src/components/ui/tooltip";

test("an icon button has its label as its name, and a click calls it", async () => {
  const onClick = vi.fn();
  render(
    <IconButton label="Reset" onClick={onClick}>
      <ResetIcon aria-hidden="true" />
    </IconButton>,
    { wrapper: TooltipProvider },
  );
  await userEvent.setup().click(screen.getByRole("button", { name: "Reset" }));
  assert.equal(onClick.mock.calls.length, 1);
});
