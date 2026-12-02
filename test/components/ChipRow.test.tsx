// ChipRow: a row of chips that scrolls sideways.
import { fireEvent, render, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { ChipRow } from "../../src/components/ChipRow";

test("ChipRow fades each edge that has more chips past it", async () => {
  render(
    <ChipRow label="Go to a Mechanic">
      <button type="button">A</button>
    </ChipRow>,
  );
  const row = screen.getByRole("group", { name: "Go to a Mechanic" });
  // happy-dom does no layout, so give the row a size: 100 wide, with 300 of chips.
  Object.defineProperty(row, "clientWidth", { value: 100 });
  Object.defineProperty(row, "scrollWidth", { value: 300 });
  row.scrollLeft = 0;
  fireEvent.scroll(row);
  assert.include(row.className, "to_left");
  row.scrollLeft = 100;
  fireEvent.scroll(row);
  assert.include(row.className, "calc(100%-2rem)", "both edges");
  row.scrollLeft = 200;
  fireEvent.scroll(row);
  assert.include(row.className, "to_right,transparent,black_2rem)]");
});
