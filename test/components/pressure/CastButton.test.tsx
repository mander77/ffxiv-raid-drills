// CastButton: one cast on the casts coming up.
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, test, vi } from "vitest";
import { CastButton } from "../../../src/components/pressure/CastButton";
import type { CastMark } from "../../../src/lib/fight";

const MARK = { i: 0, name: "Crown of Arcadia", t: 42 } as CastMark;

test("in the player it is a button that goes to the cast's time", async () => {
  const onGoTo = vi.fn();
  render(
    <CastButton mark={MARK} onGoTo={onGoTo}>
      Crown
    </CastButton>,
  );
  await userEvent.setup().click(screen.getByRole("button", { name: "Go to Crown of Arcadia" }));
  assert.deepEqual(onGoTo.mock.calls, [[42]]);
});

test("in the run it is only shown", () => {
  render(<CastButton mark={MARK}>Crown</CastButton>);
  assert.ok(screen.getByText("Crown"));
  assert.isNull(screen.queryByRole("button"));
});
