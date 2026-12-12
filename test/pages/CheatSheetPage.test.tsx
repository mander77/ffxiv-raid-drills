// The Cheat Sheet page, on the made-up test fight: the timeline, every mechanic with its links, the
// sources and your progress. M11S's own sheet is in test/data/fights/m11s/pages.test.tsx.
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { assert, test } from "vitest";
import { CheatSheetPage } from "../../src/pages/CheatSheetPage";
import { useProgressStore } from "../../src/stores/progress";
import { useRoleStore } from "../../src/stores/role";
import { TEST_FIGHT } from "../fixtures/testFight";
import { render } from "../render";

/** Draw the sheet for a role. Its links need a router around them. */
function draw(role: "H1" | "H2"): void {
  useRoleStore.setState({ role });
  render(
    <MemoryRouter>
      <CheatSheetPage />
    </MemoryRouter>,
  );
}

test("the cheat sheet shows the timeline for your role, one row per line", () => {
  draw("H2");
  assert.ok(screen.getByText("Your Timeline as H2"));
  // One header row, then one row per timeline line.
  assert.equal(screen.getAllByRole("row").length, TEST_FIGHT.timeline.length + 1);
});

// A phone shows the mechanic cell's copy of "What you do" and a wider screen its own column;
// the CSS that picks one is checked in the browser (e2e/layout.spec.ts).
test("each timeline row has what you do under its mechanic, and in its own column", () => {
  draw("H2");
  const rows = screen.getAllByRole("row").slice(1);
  for (const [i, line] of TEST_FIGHT.timeline.entries()) {
    const [time, mechanic, whatYouDo] = within(rows[i]).getAllByRole("cell");
    const job = line.job("H2")[0];
    assert.equal(time.textContent, line.time);
    assert.ok(within(mechanic).getByText(line.name));
    assert.equal(within(mechanic).getByRole("listitem").textContent, job);
    assert.equal(within(whatYouDo).getByRole("listitem").textContent, job);
  }
});

test("every mechanic has its picture, under its phase, for your role", () => {
  draw("H2");
  assert.ok(screen.getByRole("heading", { name: "Every Mechanic as H2" }));
  assert.equal(screen.getAllByRole("img", { name: /on the arena/ }).length, TEST_FIGHT.reference.length);
  const phase1 = screen.getByRole("region", { name: "Phase 1: Test Phase" });
  assert.ok(within(phase1).getByRole("img", { name: /^Test Spread on the arena/ }));
  // The rules are the Learn cards' rules.
  assert.ok(screen.getByText("Test rule: go south."));
});

test("the buttons at the top jump to each section of the page", () => {
  draw("H1");
  const chips = within(screen.getByRole("navigation", { name: "Sections on this page" })).getAllByRole("link");
  assert.deepEqual(
    chips.map((c) => c.textContent),
    ["Phase 1", "Panic Reset", "Timeline", "Sources", "Your Progress"],
  );
  // Each one goes to a section that is on the page.
  for (const c of chips) assert.ok(document.getElementById(c.getAttribute("href")?.slice(1) ?? ""), c.textContent ?? "");
});

test("each mechanic links to the tabs that train it, and only the drills your job type plays", () => {
  draw("H1");
  assert.equal(screen.getAllByRole("link", { name: "Learn" }).length, TEST_FIGHT.reference.length);
  const links = within(screen.getByRole("navigation", { name: "Train Test Spread" })).getAllByRole("link");
  // Test Buster is for the tanks: a healer has no link to it.
  assert.deepEqual(
    links.map((l) => [l.textContent, l.getAttribute("href")]),
    [
      ["Learn", "/learn/t-learn"],
      ["Practice: Test Spread", "/practice/t-spread"],
      ["Practice: Test Look Ahead", "/practice/t-look"],
      ["Practice: Test Split", "/practice/t-split"],
      ["Practice: Test Split Stack", "/practice/t-split-stack"],
      ["Practice: Test Dodge", "/practice/t-dodge"],
      ["What Comes Next", "/learn/n-0"],
    ],
  );
});

test("a mechanic whose answer is the same for every role shows no answer of your own", () => {
  draw("H2");
  assert.isNull(screen.queryByText("As H2:"));
});

test("every source opens in a new tab", () => {
  draw("H1");
  const guide = screen.getByRole("link", { name: "Test guide" });
  assert.equal(guide.getAttribute("target"), "_blank");
});

test("Your progress counts your role's answers; Reset asks once, then erases every role", async () => {
  useProgressStore.setState({
    scores: {
      test: {
        H1: {
          "t-learn": { seen: 2, correct: 1 },
          "t-spread": { seen: 1, correct: 1 },
        },
        H2: { "t-learn": { seen: 1, correct: 0 } },
      },
    },
  });
  draw("H1");
  const user = userEvent.setup();
  assert.ok(screen.getByText(/You answered 2 different items as H1/));
  await user.click(screen.getByRole("button", { name: "Reset My Progress" }));
  assert.equal(Object.keys(useProgressStore.getState().scores.test ?? {}).length, 2, "the first click only asks");
  await user.click(screen.getByRole("button", { name: "Click Again to Erase Progress" }));
  assert.deepEqual(useProgressStore.getState().scores.test, {});
  assert.ok(screen.getByText(/You answered 0 different items/));
});
