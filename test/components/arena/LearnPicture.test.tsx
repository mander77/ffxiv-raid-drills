// LearnPicture: a still arena picture for a Learn card.
import { screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { LearnPicture } from "../../../src/components/arena/LearnPicture";
import { LEARN_PICTURES } from "../../../src/data/fights/m11s/pictures";
import { SLOT_NAMES } from "../../../src/lib/party";
import type { Overlay } from "../../../src/types";
import { render, staticMarkup } from "../../render";

/** The first picture with a correct area to show after the answer. */
const FIG = Object.values(LEARN_PICTURES)
  .map((build) => build?.("H1"))
  .find((f) => f?.answer?.length);

test("the correct area shows in green only after the answer", () => {
  if (!FIG) throw new Error("no picture with an answer");
  const { container, rerender } = render(<LearnPicture fig={FIG} answered={false} label="The card" />);
  assert.ok(screen.getByRole("img", { name: "The card" }));
  assert.isNull(container.querySelector(".zone.correct"));
  rerender(<LearnPicture fig={FIG} answered label="The card" />);
  assert.ok(container.querySelector(".zone.correct"));
});

test.each(["k-split-kb", "k-split-fb", "k-split-corner", "k-split-towers23"])(
  "%s: after the answer, each other tethered player has a lighter tether from their portal to their mark",
  (id) => {
    for (const s of SLOT_NAMES) {
      const f = LEARN_PICTURES[id]?.(s);
      if (!f) throw new Error(`no picture ${id}`);
      const tethered = Object.entries(f.tethers?.party ?? {});
      assert.isAtLeast(tethered.length, 3, `${s}: the others' tethers`);
      const { container, unmount } = render(<LearnPicture fig={f} answered label={id} />);
      const marks = new Map(
        [...container.querySelectorAll(".mk text")].map((t) => [
          t.textContent ?? "",
          [Number(t.getAttribute("x")), Number(t.getAttribute("y"))],
        ]),
      );
      const cords = [...container.querySelectorAll("g.tether.other line.cord")].map((l) =>
        ["x1", "y1", "x2", "y2"].map((a) => Number(l.getAttribute(a))),
      );
      for (const [who, portal] of tethered) {
        const at = marks.get(who);
        assert.ok(at, `${s}: ${who} is drawn`);
        assert.ok(
          cords.some((c) => Math.abs(c[0] - portal[0]) < 0.01 && Math.abs(c[1] - portal[1]) < 0.01 && c[2] === at[0] && c[3] === at[1]),
          `${s}: ${who}'s tether runs from their portal to their mark`,
        );
      }
      unmount();
      // Before the answer the other players are not drawn, so neither are their tethers.
      const before = render(<LearnPicture fig={f} answered={false} label={id} />);
      assert.isNull(before.container.querySelector("g.tether.other"), `${s}: none before the answer`);
      before.unmount();
    }
  },
);

test("a rock shown broken or gone replaces the whole rock at its spot, and no other", () => {
  const rocks: Overlay[] = [
    { t: "rock", x: 10, y: 90 },
    { t: "rock", x: 26, y: 74 },
    { t: "rock", x: 39, y: 61 },
  ];
  const changed: Overlay[] = [
    { t: "rock", x: 10, y: 90, state: "broken" },
    { t: "rock", x: 26, y: 74, state: "gone" },
  ];
  const html = staticMarkup(<LearnPicture fig={{ overlays: rocks, after: changed }} answered={true} label="rocks" />);
  assert.equal(html.match(/class="rock"/g)?.length, 1);
  assert.equal(html.match(/class="rock broken"/g)?.length, 1);
});
