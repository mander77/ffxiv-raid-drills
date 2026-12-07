// A hit's name over the fight's arena.
import { render, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { HitLabel } from "../../../src/components/pressure/HitLabel";

test("a hit's label names the hit, out of a screen reader's way: hits can come 0.6 s apart", () => {
  const { container } = render(
    <HitLabel
      hit={{
        n: 1,
        hit: { t: 10, name: "Crown of Arcadia", kind: "raid", cat: "raid" },
        at: [50, 50],
        tanks: { MT: [50, 30], OT: [50, 20] },
      }}
    />,
  );
  assert.equal(container.textContent, "Crown of Arcadia");
  assert.equal((container.firstChild as HTMLElement).getAttribute("aria-hidden"), "true");
  assert.equal(screen.queryByRole("status"), null);
});
