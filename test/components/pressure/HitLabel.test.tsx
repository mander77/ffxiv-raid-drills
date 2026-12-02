// A hit's name over the fight's arena.
import { render, screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { HitLabel } from "../../../src/components/pressure/HitLabel";

test("a hit's label names the hit", () => {
  render(
    <HitLabel
      hit={{
        n: 1,
        hit: { t: 10, name: "Crown of Arcadia", kind: "raid", cat: "raid" },
        at: [50, 50],
        tanks: { MT: [50, 30], OT: [50, 20] },
      }}
    />,
  );
  assert.equal(screen.getByRole("status").textContent, "Crown of Arcadia");
});
