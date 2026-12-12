// useCastTimeline: the casts coming up, moving with the fight clock.
import { screen } from "@testing-library/react";
import { assert, test } from "vitest";
import { useCastTimeline } from "../../src/hooks/useCastTimeline";
import { CASTS_PAST, castsAhead, newFightState } from "../../src/lib/fight";
import { TEST_FIGHT } from "../fixtures/testFight";
import { renderOnClock } from "../render";

/** The names of the casts in view, one item each. */
function Casts() {
  const { box, marks, itemRef } = useCastTimeline({ axis: "y", nowAt: 20, end: 10, gap: 12 });
  return (
    <div ref={box}>
      <ul>
        {marks.map((m) => (
          <li key={m.i} ref={itemRef(m.i)}>
            {m.name}
          </li>
        ))}
      </ul>
    </div>
  );
}

test("a frame of the fight clock puts the casts coming up in view", () => {
  const frame = renderOnClock(<Casts />);
  const s = newFightState("watch", TEST_FIGHT.fullFight.build("H1", "K7Q2", {}));
  s.time = 30;
  frame(s);
  const names = screen.getAllByRole("listitem").map((li) => li.textContent);
  assert.deepEqual(
    names,
    castsAhead(s, CASTS_PAST).map((m) => m.name),
  );
});
