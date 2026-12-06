import { assert, test } from "vitest";
import { Pieces } from "../../../src/components/arena/Pieces";
import type { Overlay } from "../../../src/types";
import { render } from "../../render";

test("draws each piece in order", () => {
  const pieces: Overlay[] = [
    { t: "aoe", x: 50, y: 50, r: 10 },
    { t: "tag", x: 20, y: 20, text: "SWORD" },
  ];
  const { container } = render(
    <svg>
      <title>pieces</title>
      <Pieces pieces={pieces} />
    </svg>,
  );
  assert.deepEqual(
    [...(container.querySelector("svg")?.children ?? [])].slice(1).map((e) => e.getAttribute("class")),
    ["aoe", "tag"],
  );
  assert.include(container.textContent, "SWORD");
});
