// The casts coming up (CastList) on the full fight: beside the arena, and sideways under it, on the
// made-up test fight. M11S's own casts are in test/data/fights/m11s/components.test.tsx.
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { assert, test, vi } from "vitest";
import { CastList } from "../../../src/components/fight/CastList";
import type { CastControls } from "../../../src/hooks/useCastTimeline";
import { FightFrameContext, FightFrames } from "../../../src/hooks/useFightFrame";
import { newFightState } from "../../../src/lib/fight";
import { TEST_FIGHT } from "../../fixtures/testFight";

/** Draw a timeline, then run the fight clock at `t` seconds: the first frame puts the casts in
    the list, the second moves them and writes their seconds. */
function showAt(timeline: React.ReactNode, t: number): HTMLElement {
  const frames = new FightFrames();
  render(<FightFrameContext value={frames}>{timeline}</FightFrameContext>);
  const s = newFightState("watch", TEST_FIGHT.fullFight.build("H1", "K7Q2", {}));
  s.time = t;
  for (let frame = 0; frame < 2; frame++) {
    act(() => {
      frames.run(s);
    });
  }
  return screen.getByRole("region", { name: "Casts coming up" });
}

/** Controls that only note what they were asked. */
function spyControls() {
  return { goTo: vi.fn(), hold: vi.fn(), scrub: vi.fn() } satisfies CastControls;
}

for (const [name, lineAxis, axis] of [
  ["the line beside the arena", "y", "clientY"],
  ["the sideways line under the arena", "x", "clientX"],
] as const) {
  const timeline = <CastList axis={lineAxis} />;
  test(`${name} lists the casts of the next 30 seconds, with their seconds to go`, () => {
    const list = within(showAt(timeline, 40)).getByRole("list");
    const names = within(list)
      .getAllByRole("listitem")
      .map((li) => li.textContent);
    // Test Raidwide goes off at 46: 6 seconds to go.
    assert.include(names, "6Test Raidwide");
    // Test Split 2 goes off at 75, 35 seconds away.
    for (const n of names) assert.notInclude(n, "Test Split 2");
  });

  test(`${name} has a key to its squares: a cast and a hit`, () => {
    const box = showAt(timeline, 46);
    assert.ok(within(box).getByText("Cast"));
    assert.ok(within(box).getByText("Hit"));
  });

  test(`${name} in the run only shows the casts: none is a button`, () => {
    const box = showAt(timeline, 46);
    assert.isNull(within(box).queryByRole("button"));
  });

  test(`${name} in the player: a click on a cast goes to it`, () => {
    const controls = spyControls();
    const box = showAt(<CastList axis={lineAxis} controls={controls} />, 40);
    fireEvent.click(within(box).getByRole("button", { name: "Go to Test Raidwide" }));
    // Test Raidwide goes off at 46.
    assert.closeTo(controls.goTo.mock.calls[0][0], 46, 0.05);
  });

  test(`${name} in the player: a drag holds the clock, moves it on, and lets go`, () => {
    const controls = spyControls();
    const line = showAt(<CastList axis={lineAxis} controls={controls} />, 46).firstElementChild as HTMLElement;
    fireEvent.pointerDown(line, { pointerId: 1, button: 0, [axis]: 100 });
    // A small move is still a click.
    fireEvent.pointerMove(line, { pointerId: 1, [axis]: 98 });
    assert.equal(controls.hold.mock.calls.length, 0);
    // Dragging up (or left) moves the clock on, the way the casts go.
    fireEvent.pointerMove(line, { pointerId: 1, [axis]: 80 });
    assert.deepEqual(controls.hold.mock.calls, [[true]]);
    assert.isAbove(controls.scrub.mock.calls[0][0], 46);
    fireEvent.pointerUp(line, { pointerId: 1, [axis]: 80 });
    assert.deepEqual(controls.hold.mock.calls, [[true], [false]]);
  });

  test(`${name} in the player: the mouse wheel moves the clock, and the page does not scroll`, () => {
    const controls = spyControls();
    const line = showAt(<CastList axis={lineAxis} controls={controls} />, 46).firstElementChild as HTMLElement;
    // Down moves the clock on, up moves it back.
    assert.isFalse(fireEvent.wheel(line, { deltaY: 40 }), "the page does not scroll");
    assert.isAbove(controls.scrub.mock.calls[0][0], 46);
    fireEvent.wheel(line, { deltaY: -40 });
    assert.isBelow(controls.scrub.mock.calls[1][0], 46);
  });

  test(`${name} in the run: the mouse wheel scrolls the page, as anywhere else`, () => {
    const line = showAt(<CastList axis={lineAxis} />, 46).firstElementChild as HTMLElement;
    assert.isTrue(fireEvent.wheel(line, { deltaY: 40 }), "the page scrolls");
  });
}
