// Practice: a mechanic opens with a pattern code in the address, a click answers, Show me helps
// without counting, and an incorrect spot waits for Next step.

import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, beforeAll, beforeEach, test } from "vitest";
import { M11S } from "../../src/data/fights/m11s";
import { DRILLS } from "../../src/data/fights/m11s/drills";
import { rotZone, stepZone, zoneCenter } from "../../src/lib/geometry";
import { buildPattern, inFightOrder } from "../../src/lib/practice";
import { practiceDrill } from "../../src/lib/reference";
import { PracticePage } from "../../src/pages/PracticePage";
import { useProgressStore } from "../../src/stores/progress";
import type { Point } from "../../src/types";
import { TEST_FIGHT } from "../fixtures/testFight";
import { openRoute, resetStores, stubScreenMatrix, where } from "../render";

const FIRST = [...DRILLS].sort(inFightOrder)[0];
const CODE = "K7Q2";

beforeAll(stubScreenMatrix);
beforeEach(() => {
  resetStores();
});
const open = (path: string) =>
  openRoute(path, {
    "/practice/:drill?/:code?": <PracticePage />,
  });
const arena = (): Element => screen.getByRole("img", { name: /Arena map/ });
const clickAt = (p: Point): boolean => fireEvent.click(arena(), { clientX: p[0], clientY: p[1] });

/** The correct spot of the first step of the first mechanic, for the test's code. */
function firstRightSpot(): Point {
  const pattern = buildPattern(FIRST, "H1", CODE);
  const base = stepZone(pattern.scene.steps[0], []);
  if (!base) throw new Error("no zone");
  return zoneCenter(rotZone(base, pattern.quarterTurns));
}

test("the first mechanic is one step, which these tests rely on", () => {
  assert.equal(buildPattern(FIRST, "H1", CODE).scene.steps.length, 1);
});

test("Practice with no mechanic opens the first one with a new pattern code", () => {
  open("/practice");
  assert.match(where() ?? "", new RegExp(`^/practice/${FIRST.id}/[2-9A-HJ-NP-Z]{4}$`));
});

test("a fight with no mechanics for your role says so, and does not break", () => {
  // The test fight's one mechanic, played by the tanks only: a healer has none.
  const tanksOnly = { ...TEST_FIGHT, drills: TEST_FIGHT.drills.map((d) => ({ ...d, roles: ["Tank" as const] })) };
  openRoute("/practice", { "/practice/:drill?/:code?": <PracticePage /> }, tanksOnly);
  assert.ok(screen.getByText("Not yet available for your role."));
  assert.equal(where(), "/practice");
});

test("a link with a code keeps that pattern", () => {
  open(`/practice/${FIRST.id}/${CODE}`);
  assert.equal(where(), `/practice/${FIRST.id}/${CODE}`);
  assert.ok(screen.getByRole("img", { name: "Arena map. Click where you stand." }), "the arena says a click picks your spot");
});

test("a correct click answers the step and counts in your score", () => {
  open(`/practice/${FIRST.id}/${CODE}`);
  clickAt(firstRightSpot());
  assert.ok(screen.getAllByRole("status").some((s) => s.textContent === "Correct"));
  assert.deepEqual(useProgressStore.getState().scores.m11s?.H1?.[FIRST.id], { seen: 1, correct: 1 });
  assert.ok(arena().querySelector(".zlabel"), "the correct spot is tagged");
});

test("Show me draws the spot, and a try with it does not count", async () => {
  open(`/practice/${FIRST.id}/${CODE}`);
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Show Me" }));
  assert.ok(arena().querySelector(".zone.pick"), "the correct area shows in blue");
  assert.equal(screen.getByRole("button", { name: "Hide" }).getAttribute("aria-pressed"), "true");
  clickAt(firstRightSpot());
  assert.ok(screen.getAllByRole("status").some((s) => s.textContent === "Correct"));
  assert.isUndefined(useProgressStore.getState().scores.m11s?.H1?.[FIRST.id]);
});

test("an incorrect spot says so and counts, and Reset starts over", async () => {
  open(`/practice/${FIRST.id}/${CODE}`);
  const user = userEvent.setup();
  clickAt([-40, -40]);
  assert.ok(screen.getAllByText("Not there").length > 0);
  assert.ok(arena().querySelector(".pick.incorrect"), "your click shows in red");
  assert.deepEqual(useProgressStore.getState().scores.m11s?.H1?.[FIRST.id], { seen: 1, correct: 0 });
  await user.click(screen.getByRole("button", { name: "Reset" }));
  assert.isNull(arena().querySelector(".pick"), "a fresh try");
  assert.equal(where(), `/practice/${FIRST.id}/${CODE}`, "the same pattern");
});

test("the mechanic's panel names what you do in it, and the list opens another mechanic with a new code", async () => {
  open(`/practice/${FIRST.id}/${CODE}`);
  assert.ok(within(screen.getByRole("region", { name: "The mechanic" })).getByText("Spread"));
  const second = [...DRILLS].sort(inFightOrder)[1];
  await userEvent.setup().click(screen.getAllByRole("link", { name: new RegExp(`${second.title}$`) })[0]);
  assert.match(where() ?? "", new RegExp(`^/practice/${second.id}/[2-9A-HJ-NP-Z]{4}$`));
});

/** Answers `steps` steps of the mechanic on screen with a click off every spot, and Next step after each. */
async function answerOff(steps: number): Promise<void> {
  const user = userEvent.setup();
  for (let s = 0; s < steps; s++) {
    clickAt([-40, -40]);
    const next = screen.queryByRole("button", { name: "Next Step" });
    if (next) await user.click(next);
  }
}
const VOID = practiceDrill(M11S, "m-void");
const SHORTER = practiceDrill(M11S, "m-void-2");

test("Void Stardust has more steps than its second time after it, which the next tests rely on", () => {
  if (!VOID || !SHORTER) throw new Error("no m-void or m-void-2");
  assert.isAbove(buildPattern(VOID, "H1", CODE).scene.steps.length, buildPattern(SHORTER, "H1", CODE).scene.steps.length);
});

for (const [how, go] of [
  ["Next Mechanic", () => userEvent.setup().click(screen.getByRole("button", { name: "Next Mechanic" }))],
  ["Enter", () => userEvent.setup().keyboard("{Enter}")],
] as const) {
  test(`${how} after a mechanic with many steps opens a shorter one at its first step`, async () => {
    if (!VOID || !SHORTER) throw new Error("no m-void or m-void-2");
    open(`/practice/${VOID.id}/${CODE}`);
    await answerOff(buildPattern(VOID, "H1", CODE).scene.steps.length);
    assert.ok(screen.getByRole("button", { name: "Next Mechanic" }), "the mechanic is done");
    await go();
    assert.match(where() ?? "", new RegExp(`^/practice/${SHORTER.id}/`));
    assert.ok(screen.getByRole("heading", { name: SHORTER.title }));
    assert.ok(screen.getByRole("button", { name: "Show Me" }), "the new mechanic asks its first step");
  });
}

test("a click in the list on a mechanic with fewer steps than you answered opens it at its first step", async () => {
  if (!VOID || !SHORTER) throw new Error("no m-void or m-void-2");
  open(`/practice/${VOID.id}/${CODE}`);
  await answerOff(3);
  await userEvent.setup().click(screen.getAllByRole("link", { name: (name) => name.endsWith(SHORTER.title) })[0]);
  assert.match(where() ?? "", new RegExp(`^/practice/${SHORTER.id}/`));
  assert.ok(screen.getByRole("heading", { name: SHORTER.title }));
  assert.ok(screen.getByRole("button", { name: "Show Me" }), "the new mechanic asks its first step");
});

/** The step chips, as buttons, after a try. */
const stepButtons = (): HTMLElement[] => within(screen.getByRole("list", { name: "Steps" })).queryAllByRole("button", { name: /^Step \d/ });

test("during a try the step chips only show progress; after it, a chip shows that step", async () => {
  if (!VOID) throw new Error("no m-void");
  const steps = buildPattern(VOID, "H1", CODE).scene.steps;
  open(`/practice/${VOID.id}/${CODE}`);
  await answerOff(2);
  assert.lengthOf(stepButtons(), 0, "no chip is a button during the try");
  await answerOff(steps.length - 2);
  assert.lengthOf(stepButtons(), steps.length, "every chip is a button after the try");
  assert.ok(screen.getByText(`0 of ${steps.length} correct`), "the result shows first");

  const user = userEvent.setup();
  await user.click(stepButtons()[1]);
  assert.equal(stepButtons()[1].getAttribute("aria-current"), "step");
  assert.ok(
    screen.getAllByRole("status").some((s) => s.textContent === `Step 2/${steps.length} Not there`),
    "the bar names the step and how it went",
  );
  assert.ok(screen.getByRole("img", { name: "Arena map." }), "the arena takes no clicks in review");
  assert.lengthOf(arena().querySelectorAll(".pick"), 1, "your click of that step shows");

  await user.keyboard("{ArrowRight}");
  assert.equal(stepButtons()[2].getAttribute("aria-current"), "step", "the arrow goes on, from the chip");
  assert.equal(document.activeElement, stepButtons()[2], "the focus goes with it");
});

test("Try from here keeps the answers before the step and asks it again, without a score", async () => {
  if (!VOID) throw new Error("no m-void");
  const steps = buildPattern(VOID, "H1", CODE).scene.steps;
  open(`/practice/${VOID.id}/${CODE}`);
  await answerOff(steps.length);
  const scored = useProgressStore.getState().scores.m11s?.H1?.[VOID.id];
  const user = userEvent.setup();
  await user.click(stepButtons()[2]);
  await user.click(screen.getByRole("button", { name: "Try From Here" }));
  assert.ok(screen.getByText(`3/${steps.length}`), "step 3 is asked");
  assert.ok(screen.getByRole("listitem", { name: "Step 2, incorrect" }), "the answers before it stay");
  assert.ok(screen.getByRole("listitem", { name: "Step 3, now" }));
  assert.lengthOf(stepButtons(), 0, "the chips are badges again");
  await answerOff(steps.length - 2);
  assert.lengthOf(stepButtons(), steps.length, "the try is done again");
  assert.deepEqual(useProgressStore.getState().scores.m11s?.H1?.[VOID.id], scored, "the part try did not count");
});

test("Reset after a review starts the whole mechanic again", async () => {
  if (!VOID) throw new Error("no m-void");
  open(`/practice/${VOID.id}/${CODE}`);
  await answerOff(buildPattern(VOID, "H1", CODE).scene.steps.length);
  const user = userEvent.setup();
  await user.click(stepButtons()[1]);
  await user.click(screen.getByRole("button", { name: "Reset" }));
  assert.ok(screen.getByRole("listitem", { name: "Step 1, now" }));
  assert.ok(screen.getByRole("button", { name: "Show Me" }));
});
