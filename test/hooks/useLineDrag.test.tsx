// useLineDrag: drag a line of the fight along its axis.
import { fireEvent, render, screen } from "@testing-library/react";
import { assert, test, vi } from "vitest";
import { type LineDrag, useLineDrag } from "../../src/hooks/useLineDrag";

interface LineProps {
  drag?: LineDrag;
  mouseOnly?: boolean;
}

function Line({ drag, mouseOnly }: LineProps) {
  return <div data-testid="line" {...useLineDrag("y", drag, mouseOnly)} />;
}

/** A drag that notes what it was asked. */
function noted() {
  const calls: string[] = [];
  const drag: LineDrag = {
    start: () => calls.push("start"),
    move: (moved) => calls.push(`move ${moved}`),
    end: () => calls.push("end"),
  };
  return { calls, drag };
}

/** A pointer at y pixels down the line. */
const at = (y: number, pointerType = "mouse") => ({ pointerId: 1, button: 0, clientY: y, pointerType });

test("a press becomes a drag only once it moves a few pixels", () => {
  const { calls, drag } = noted();
  render(<Line drag={drag} />);
  const line = screen.getByTestId("line");
  const capture = vi.fn();
  line.setPointerCapture = capture;
  fireEvent.pointerDown(line, at(100));
  fireEvent.pointerMove(line, at(102));
  assert.deepEqual(calls, [], "a small move is still a click");
  fireEvent.pointerMove(line, at(110));
  fireEvent.pointerUp(line, at(110));
  assert.deepEqual(calls, ["start", "move 10", "end"]);
  assert.equal(capture.mock.calls.length, 1, "the line holds the pointer");
});

test("with mouseOnly, a finger scrolls the box instead of dragging", () => {
  const { calls, drag } = noted();
  render(<Line drag={drag} mouseOnly />);
  const line = screen.getByTestId("line");
  fireEvent.pointerDown(line, at(100, "touch"));
  fireEvent.pointerMove(line, at(140, "touch"));
  assert.deepEqual(calls, []);
});
