// RunScore: the end screen of the run.
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { assert, test } from "vitest";
import { RunScore } from "../../../src/components/pressure/RunScore";
import type { StepResult } from "../../../src/types";
import { TEST_FIGHT } from "../../fixtures/testFight";

test("after the run: the score, and a Practice link for each mechanic with a miss", () => {
  const fight = TEST_FIGHT.fullFight.build("H1", "K7Q2", {});
  const miss: StepResult = { spot: [0, 0], correct: false, zone: { c: [50, 50], r: 1 }, drop: null };
  const results = fight.segs.map((_seg, i) => (i === 0 ? [miss] : []));
  render(
    <MemoryRouter>
      <RunScore fight={fight} results={results} stopped onAgain={() => {}} onWatch={() => {}} />
    </MemoryRouter>,
  );
  assert.ok(screen.getByText("0 of 1 spots correct"));
  assert.ok(screen.getByText(`Full fight · Stopped at mechanic 1 of ${fight.segs.length}`));
  const list = screen.getByRole("list", { name: "Practice These" });
  assert.equal(within(list).getAllByRole("listitem").length, 1);
  const link = within(list).getByRole("link", { name: "Practice It" });
  assert.equal(link.getAttribute("href"), `/practice/${fight.segs[0].drills[0]}`);
});
