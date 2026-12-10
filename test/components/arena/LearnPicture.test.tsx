// LearnPicture: a still arena picture for a Learn card, on the made-up test fight. M11S's own
// pictures with tethers are in test/data/fights/m11s/arenaPictures.test.tsx.
import { screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { LearnPicture } from "../../../src/components/arena/LearnPicture";
import type { Overlay, Picture } from "../../../src/types";
import { TEST_FIGHT } from "../../fixtures/testFight";
import { closestApart, HALF_MARK } from "../../points";
import { render, staticMarkup } from "../../render";

/** The test fight's Learn picture, which has a correct area to show after the answer. */
const FIG = TEST_FIGHT.pictures["t-learn"]?.("H1");

test("the correct area shows in green only after the answer", () => {
  if (!FIG?.answer?.length) throw new Error("no picture with an answer");
  const { container, rerender } = render(<LearnPicture fig={FIG} answered={false} label="The card" />);
  assert.ok(screen.getByRole("img", { name: "The card" }));
  assert.isNull(container.querySelector(".zone.correct"));
  rerender(<LearnPicture fig={FIG} answered label="The card" />);
  assert.ok(container.querySelector(".zone.correct"));
});

test("after the answer, each other tethered player has a lighter tether from their portal to their mark", () => {
  // H1 with a mark of its own; three others stand at their spots, two of them tethered.
  const fig: Picture = {
    overlays: [{ t: "mark", x: 25, y: 60, label: "H1" }],
    answer: [{ c: [25, 60], r: 5 }],
    party: { MT: [25, 20], M1: [30, 40], R1: [25, 80] },
    tethers: { party: { MT: [5, 20], R1: [5, 80] } },
  };
  const tethered = Object.entries(fig.tethers?.party ?? {});
  const { container, unmount } = render(<LearnPicture fig={fig} answered label="x" />);
  const marks = new Map(
    [...container.querySelectorAll(".mk text")].map((t) => [
      t.textContent ?? "",
      [Number(t.getAttribute("x")), Number(t.getAttribute("y"))],
    ]),
  );
  const cords = [...container.querySelectorAll("g.tether.other line.cord")].map((l) =>
    ["x1", "y1", "x2", "y2"].map((a) => Number(l.getAttribute(a))),
  );
  assert.lengthOf(cords, tethered.length, "one for each tethered player");
  for (const [who, portal] of tethered) {
    const at = marks.get(who);
    assert.ok(at, `${who} is drawn`);
    assert.ok(
      cords.some((c) => Math.abs(c[0] - portal[0]) < 0.01 && Math.abs(c[1] - portal[1]) < 0.01 && c[2] === at[0] && c[3] === at[1]),
      `${who}'s tether runs from their portal to their mark`,
    );
  }
  unmount();
  // Before the answer the other players are not drawn, so neither are their tethers.
  const before = render(<LearnPicture fig={fig} answered={false} label="x" />);
  assert.isNull(before.container.querySelector("g.tether.other"), "none before the answer");
});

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

test("on a split arena the question shows the whole split, and the answer frames your platform", () => {
  /** The CSS transform of the picture's floor and pieces. */
  const transformOf = (container: HTMLElement): string =>
    (container.querySelector("rect.floor")?.parentElement as HTMLElement | null)?.style.transform ?? "";
  // H1 on the west platform, with an answer there too.
  const fig: Picture = {
    overlays: [{ t: "mark", x: 25, y: 60, label: "H1" }],
    split: true,
    answer: [{ c: [25, 40], r: 5 }],
    options: [{ pieces: [], zones: [{ c: [25, 40], r: 5 }] }],
  };
  const whole = transformOf(render(<LearnPicture fig={fig} answered={false} label="x" />).container);
  const asked = render(<LearnPicture fig={fig} answered={false} you="H1" label="x" />);
  assert.equal(transformOf(asked.container), whole, "asked: the whole split, as with no role");
  asked.rerender(<LearnPicture fig={fig} answered={false} preview={fig.options?.[0]} you="H1" label="x" />);
  assert.equal(transformOf(asked.container), whole, "an answer you point at keeps the whole split");
  asked.rerender(<LearnPicture fig={fig} answered you="H1" label="x" />);
  assert.notEqual(transformOf(asked.container), whole, "answered: your platform");
});

/** The roles drawn as your own mark, in its glow (YouMark), in a picture. */
const glowing = (c: HTMLElement): string[] => [...c.querySelectorAll("g.you .mk text")].map((t) => t.textContent ?? "");

test("your mark has its glow, whether the picture draws it or stands you with the party", () => {
  const fig: Picture = {
    overlays: [{ t: "mark", x: 25, y: 60, label: "H1" }],
    party: { MT: [25, 20] },
  };
  assert.deepEqual(glowing(render(<LearnPicture fig={fig} answered you="H1" label="x" />).container), ["H1"]);
  // In the party: your spot on the answer, drawn once, in its glow.
  const inParty: Picture = { overlays: [], party: { MT: [25, 20], H1: [40, 40] } };
  const { container } = render(<LearnPicture fig={inParty} answered you="H1" label="y" />);
  assert.deepEqual(glowing(container), ["H1"]);
  assert.lengthOf(
    [...container.querySelectorAll(".mk text")].filter((t) => t.textContent === "H1"),
    1,
  );
});

test("with no role given, every mark is drawn alike, with no glow", () => {
  const fig: Picture = { overlays: [{ t: "mark", x: 25, y: 60, label: "H1" }] };
  assert.deepEqual(glowing(render(<LearnPicture fig={fig} answered label="x" />).container), []);
});

test("a head marker on you shows over your glow", () => {
  const fig: Picture = {
    overlays: [
      { t: "meteorMark", x: 25, y: 60 },
      { t: "mark", x: 25, y: 60, label: "H1" },
    ],
  };
  const marks = render(<LearnPicture fig={fig} answered you="H1" label="x" />).container.querySelector('[data-layer="marks"]');
  const order = [...(marks?.querySelectorAll("g.you, g.meteormk") ?? [])].map((e) => e.getAttribute("class"));
  assert.deepEqual(order, ["you", "meteormk"], "your mark, then the meteor marker over it");
});

test("players on one spot are drawn a little apart, each mark showing, yours on the spot", () => {
  const spot: [number, number] = [50, 33];
  const fig: Picture = { overlays: [], party: { MT: spot, OT: spot, H1: spot, H2: spot, M1: spot, M2: spot, R1: spot, R2: spot } };
  const { container } = render(<LearnPicture fig={fig} answered label="x" you="H1" />);
  const others = [...container.querySelectorAll(".mk text")]
    .filter((t) => !t.closest(".you"))
    .map((t): [number, number] => [Number(t.getAttribute("x")), Number(t.getAttribute("y"))]);
  assert.lengthOf(others, 7, "the seven others");
  assert.equal(container.querySelector(".you")?.getAttribute("transform"), "translate(50 33)", "your mark stays on the spot");
  const marks = [spot, ...others];
  assert.isAtLeast(closestApart(marks), HALF_MARK, "every mark shows");
});
