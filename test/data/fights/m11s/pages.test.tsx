// M11S's own pages: Home, Learn, Timeline, the Cheat Sheet and Pressure, with M11S's cards,
// mechanics, picks and sources. test/pages/ checks each page on the test fight.

import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { assert, beforeAll, beforeEach, describe, test } from "vitest";
import { M11S } from "../../../../src/data/fights/m11s";
import { LEARN_CARDS, TIMELINE_CARDS } from "../../../../src/data/fights/m11s/cards";
import { RANDOM } from "../../../../src/data/fights/m11s/fight";
import { REFERENCE } from "../../../../src/data/fights/m11s/reference";
import { inFightOrder } from "../../../../src/lib/practice";
import { playerLink } from "../../../../src/lib/pressure";
import { CheatSheetPage } from "../../../../src/pages/CheatSheetPage";
import { HomePage } from "../../../../src/pages/HomePage";
import { LearnPage } from "../../../../src/pages/LearnPage";
import { PressurePage } from "../../../../src/pages/PressurePage";
import { TimelinePage } from "../../../../src/pages/TimelinePage";
import { choicesOf, usePressureStore } from "../../../../src/stores/pressure";
import { roundOf, scoresOf, useProgressStore } from "../../../../src/stores/progress";
import { useSlotStore } from "../../../../src/stores/slot";
import { correctAnswer } from "../../../m11s";
import { openRoute, render, resetStores, stubScreenMatrix, where } from "../../../render";

describe("HomePage", () => {
  test("Home links to the tabs that exist, in order, and shows your slot", () => {
    useSlotStore.setState({ slot: "H2" });
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
      { fight: M11S },
    );
    const cards = screen.getAllByRole("listitem").map((li) => within(li).getByRole("link").getAttribute("href"));
    assert.deepEqual(cards, ["/learn", "/practice", "/timeline", "/pressure", "/sheet"]);
    assert.match(screen.getByText(/You are set as/).textContent ?? "", /You are set as H2./);
    assert.ok(screen.getByRole("img", { name: /your spot is the green area/ }));
    assert.ok(screen.getByRole("img", { name: /My character/ }));
    assert.ok(screen.getByText("Practice fights you already studied, without being in the game."));
    assert.ok(screen.getByText(/does not teach a fight from scratch/));
    // Every role has drills, so no "only for now" follows.
    assert.match(screen.getByText(/named at the top/).textContent ?? "", /named at the top\.\s*$/);
    assert.equal(screen.getByRole("link", { name: "wtfdig strat" }).getAttribute("target"), "_blank");
    assert.ok(screen.getByText("Today: M11S tanks, healers, melee and ranged. Coming later: more fights."));
  });
});

describe("LearnPage", () => {
  const LEARN = [...LEARN_CARDS].sort(inFightOrder);

  beforeEach(() => {
    resetStores();
  });
  const open = (path: string) => openRoute(path, { "/learn/:card?": <LearnPage /> }, M11S);
  /** The answer buttons, in the order shown. */
  const answers = (): HTMLElement[] => screen.getAllByRole("button").filter((b) => /^\d/.test(b.textContent ?? ""));

  test("number keys pick, Enter locks in, and Enter again goes to the next card", () => {
    open(`/learn/${LEARN[0].id}`);
    fireEvent.keyDown(window, { key: "1" });
    assert.equal(answers()[0].getAttribute("aria-pressed"), "true");
    fireEvent.keyDown(window, { key: "Enter" });
    assert.equal(useProgressStore.getState().rounds.m11s?.learn.done, 1);
    // Next has the focus now, so Enter on it is a click.
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    assert.equal(where(), `/learn/${LEARN[1].id}`);
  });

  test("a chip goes to the first card of its mechanic", async () => {
    open(`/learn/${LEARN[0].id}`);
    const user = userEvent.setup();
    const chips = screen.getByRole("group", { name: "Go to a Mechanic" });
    assert.equal(within(chips).getByRole("button", { current: true }).textContent, "Raw Steel");
    await user.click(screen.getByRole("button", { name: "Weapons" }));
    assert.equal(where(), "/learn/k-first-weapon");
  });
});

describe("TimelinePage", () => {
  const TIMELINE = [...TIMELINE_CARDS].sort(inFightOrder);

  beforeEach(() => {
    resetStores();
  });
  const open = (path: string) => openRoute(path, { "/timeline/:card?": <TimelinePage /> }, M11S);
  /** The answer buttons, in the order shown. */
  const answers = (): HTMLElement[] => screen.getAllByRole("button").filter((b) => /^\d/.test(b.textContent ?? ""));

  test("a Timeline card answers with one click and shows the coming rows", async () => {
    open(`/timeline/${TIMELINE[0].id}`);
    const user = userEvent.setup();
    assert.ok(screen.getByRole("list", { name: "Fight timeline" }));
    assert.ok(screen.getAllByText("? ? ?").length > 0, "the names hide until the answer");
    const correct = answers().find((b) => b.textContent?.includes(correctAnswer(TIMELINE[0].id)));
    if (!correct) throw new Error("no correct answer");
    await user.click(correct);
    assert.equal(screen.queryAllByText("? ? ?").length, 0, "the names show after the answer");
    assert.equal(useProgressStore.getState().rounds.m11s?.timeline.correct, 1);
  });

  test("a card just after a raidwide hit counts down from the hit, not from its row", () => {
    // Mammoth Meteor x2 (9:01) is in the Ecliptic Stampede row (8:54); Crown of Arcadia is at 9:39.
    open("/timeline/h-25");
    assert.ok(screen.getByText(/just after the Mammoth Meteor x2 \(9:01\)/));
    assert.ok(screen.getByText(/^9:01 of /));
    assert.ok(screen.getByText("in 38 s"));
  });
});

describe("CheatSheetPage", () => {
  /** Draw M11S's sheet for a slot. Its links need a router around them. */
  function draw(slot: "H1" | "H2"): void {
    useSlotStore.setState({ slot });
    render(
      <MemoryRouter>
        <CheatSheetPage />
      </MemoryRouter>,
      { fight: M11S },
    );
  }

  test("every mechanic has its picture, under its phase, for your slot", () => {
    draw("H2");
    assert.ok(screen.getByRole("heading", { name: "Every Mechanic as H2" }));
    assert.equal(screen.getAllByRole("img", { name: /on the arena/ }).length, REFERENCE.length);
    const phase3 = screen.getByRole("region", { name: "Phase 3: Arena Split" });
    assert.ok(within(phase3).getByRole("img", { name: /^Massive Meteor on the arena/ }));
    // The rules are the Learn cards' rules, for your slot.
    assert.ok(screen.getByText("Scythe: H1 at the butt, H2 at the point, close in."));
  });

  test("the buttons at the top jump to each section of the page", () => {
    draw("H1");
    const chips = within(screen.getByRole("navigation", { name: "Sections on this page" })).getAllByRole("link");
    assert.deepEqual(
      chips.map((c) => c.textContent),
      ["Phase 1", "Phase 2", "Phase 3", "Phase 4", "Panic Reset", "Timeline", "Sources", "Your Progress"],
    );
    // Each one goes to a section that is on the page.
    for (const c of chips) assert.ok(document.getElementById(c.getAttribute("href")?.slice(1) ?? ""), c.textContent ?? "");
  });

  test("each mechanic links to the tabs that train it", () => {
    draw("H1");
    assert.equal(screen.getAllByRole("link", { name: "Learn" }).length, REFERENCE.length);
    const links = within(screen.getByRole("navigation", { name: "Train Raw Steel Trophy" })).getAllByRole("link");
    assert.deepEqual(
      links.map((l) => [l.textContent, l.getAttribute("href")]),
      [
        ["Learn", "/learn/k-raw-first"],
        ["Practice: Axe", "/practice/m-raw-axe"],
        ["Practice: Scythe", "/practice/m-raw-scythe"],
        ["Timeline", "/timeline/n-0"],
      ],
    );
  });

  test("a mechanic shows the answer that is yours alone", () => {
    draw("H2");
    assert.ok(screen.getByText(/The pocket behind him on his right/));
    assert.isNotEmpty(screen.getAllByText("As H2:"));
  });

  test("every source opens in a new tab", () => {
    draw("H1");
    const wtfdig = screen.getByRole("link", { name: "wtfdig M11S" });
    assert.equal(wtfdig.getAttribute("target"), "_blank");
  });

  test("the sources name where the times and the attack sizes come from", () => {
    draw("H1");
    assert.ok(screen.getByRole("link", { name: "cactbot r11s timeline" }));
    assert.ok(screen.getByRole("link", { name: "BossMod M11S module" }));
  });
});

describe("PressurePage", () => {
  beforeAll(stubScreenMatrix);
  beforeEach(() => {
    resetStores();
    usePressureStore.setState({ secs: 6, pauseAtMechanics: false, choices: {}, speed: 1 });
  });
  const open = (path: string) => openRoute(path, { "/pressure/:code?/:picks?": <PressurePage /> }, M11S);

  test("a quick round asks 12 timed cards, and an answer counts in its score only", async () => {
    open("/pressure");
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Start" }));
    assert.ok(screen.getByText(/Card 1 of 12/));
    assert.ok(screen.getByText("Read"), "the timer starts with the time to read");
    const answers = within(screen.getByRole("group", { name: "Answers" })).getAllByRole("button");
    await user.click(answers[0]);
    const scores = Object.values(scoresOf(useProgressStore.getState(), "m11s", "H1"));
    assert.deepEqual(
      scores.map((s) => s.seen),
      [1],
    );
    assert.equal(roundOf(useProgressStore.getState(), "m11s", "learn").done, 0, "no Learn round");
    await user.click(screen.getByRole("button", { name: "Next" }));
    assert.ok(screen.getByText(/Card 2 of 12/));
  });

  test("a shared link opens the player paused at its moment, on its mechanic", () => {
    open("/pressure/K7Q2?t=46");
    assert.ok(screen.getByRole("button", { name: "Play" }), "paused");
    assert.ok(screen.getByRole("heading", { name: "Assault Evolved" }));
    assert.ok(screen.getByText(/Paused/));
  });

  test("a tick under the slider names its mechanic, and a click goes there", async () => {
    open("/pressure/K7Q2?t=46");
    const user = userEvent.setup();
    const tick = screen.getByRole("button", { name: "Jump to Void Stardust (Second Time)" });
    await user.hover(tick);
    assert.ok(await screen.findByRole("tooltip", { name: "Void Stardust (Second Time)" }));
    await user.click(tick);
    assert.ok(screen.getByRole("heading", { name: "Void Stardust (Second Time)" }));
  });

  test("a pick in Settings goes in the address, and the moment stays", async () => {
    open("/pressure/K7Q2?t=46");
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Settings" }));
    assert.ok(screen.getByRole("heading", { name: "Fight pattern" }));
    const row = screen.getByRole("radiogroup", { name: "First Raw Steel Trophy" });
    await user.click(within(row).getByRole("radio", { name: "Axe" }));
    assert.equal(where(), "/pressure/K7Q2/raw=axe?t=46");
    assert.equal(choicesOf(usePressureStore.getState().choices[M11S.id], M11S).raw, "axe", "the pick is saved");
  });

  test("the player's address holds the code, the picks and the moment", () => {
    assert.equal(playerLink(M11S, "K7Q2", RANDOM), "/pressure/K7Q2");
    assert.equal(playerLink(M11S, "K7Q2", { ...RANDOM, raw: "axe", ult: "cw" }, 48.24), "/pressure/K7Q2/raw=axe,ult=cw?t=48.2");
  });

  test("between mechanics, Jump to next mechanic goes to the mechanic named above it", async () => {
    open("/pressure/K7Q2?t=66");
    // The panel fills in the next mechanic on the first frame of the fight clock.
    assert.ok(await screen.findByText(/Next mechanic: Void Stardust into the Second Weapons/));
    await userEvent.setup().click(screen.getByRole("button", { name: "Jump to Next Mechanic" }));
    assert.ok(screen.getByRole("heading", { name: "Void Stardust into the Second Weapons" }));
  });

  test("in the player the step chips are buttons: a click goes to that step, paused", async () => {
    open("/pressure/K7Q2?t=46");
    const steps = within(screen.getByRole("list", { name: "Steps" }));
    assert.equal(steps.getByRole("button", { name: "Step 1" }).getAttribute("aria-current"), "step", "the step asked");
    await userEvent.setup().click(steps.getByRole("button", { name: "Step 3" }));
    assert.ok(screen.getByRole("heading", { name: "Assault Evolved" }));
    // The player shows the step on the next frame of the fight clock, so wait for it.
    assert.ok(await screen.findByText("Step 3 of 3", { exact: false }));
    assert.ok(screen.getByRole("button", { name: "Play" }), "paused");
    assert.equal(steps.getByRole("button", { name: /^Step 3/ }).getAttribute("aria-current"), "step");
  });
});
