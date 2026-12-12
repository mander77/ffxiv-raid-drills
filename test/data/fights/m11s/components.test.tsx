// M11S's own casts, picks, mechanics and Timeline card in the components that show them: the casts
// coming up, the Settings sheet, the list of mechanics, the timeline picture and the settings store.
// Each component's rules for any fight are in its own test under test/components/ and test/stores/.

import { act, cleanup, fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { assert, describe, test, vi } from "vitest";
import { CastList } from "../../../../src/components/fight/CastList";
import { FightSettings } from "../../../../src/components/fight/FightSettings";
import { MechanicList } from "../../../../src/components/practice/MechanicList";
import { TimelinePicture } from "../../../../src/components/quiz/TimelinePicture";
import { TooltipProvider } from "../../../../src/components/ui/tooltip";
import { M11S } from "../../../../src/data/fights/m11s";
import { TIMELINE_CARDS } from "../../../../src/data/fights/m11s/cards";
import { DRILLS } from "../../../../src/data/fights/m11s/drills";
import { RANDOM } from "../../../../src/data/fights/m11s/fight";
import type { CastControls } from "../../../../src/hooks/useCastTimeline";
import { FightFrameContext, FightFrames } from "../../../../src/hooks/useFightFrame";
import { newFightState } from "../../../../src/lib/fight";
import { drillsFor, inFightOrder } from "../../../../src/lib/practice";
import { timelineRowOf } from "../../../../src/lib/timelineCard";
import { useRoleStore } from "../../../../src/stores/role";
import { choicesOf, useSettingsStore } from "../../../../src/stores/settings";
import type { Choices } from "../../../../src/types";
import { buildFight } from "../../../m11s";
import { render } from "../../../render";

describe("CastList", () => {
  /** Draw a timeline, then run the fight clock at `t` seconds: the first frame puts the casts in
    the list, the second moves them and writes their seconds. */
  function showAt(timeline: React.ReactNode, t: number): HTMLElement {
    const frames = new FightFrames();
    render(<FightFrameContext value={frames}>{timeline}</FightFrameContext>);
    const s = newFightState("watch", buildFight("H1", "K7Q2"));
    s.time = t;
    for (let frame = 0; frame < 2; frame++) {
      act(() => {
        frames.run(s);
      });
    }
    return screen.getByRole("region", { name: "Casts coming up" });
  }

  for (const [name, lineAxis] of [
    ["the line beside the arena", "y"],
    ["the sideways line under the arena", "x"],
  ] as const) {
    test(`${name} lists the casts of the next 30 seconds, with their seconds to go`, () => {
      const list = within(showAt(<CastList axis={lineAxis} />, 46)).getByRole("list");
      const names = within(list)
        .getAllByRole("listitem")
        .map((li) => li.textContent);
      // Assault Evolved goes off at 50.4: 5 seconds to go.
      assert.include(names, "5Assault Evolved 1");
      for (const n of names) assert.notInclude(n, "Void Stardust into");
    });

    test(`${name} in the player: a click on a cast goes to it`, () => {
      const controls = { goTo: vi.fn(), hold: vi.fn(), scrub: vi.fn() } satisfies CastControls;
      const box = showAt(<CastList axis={lineAxis} controls={controls} />, 46);
      fireEvent.click(within(box).getByRole("button", { name: "Go to Assault Evolved 1" }));
      // Assault Evolved 1 goes off at 50.4.
      assert.closeTo(controls.goTo.mock.calls[0][0], 50.4, 0.05);
    });
  }
});

describe("FightSettings", () => {
  /** Draw in M11S, inside the TooltipProvider the app puts around every page. */
  const options = { wrapper: TooltipProvider, fight: M11S };

  /** Open the Settings sheet with its button. */
  async function openSettings(): Promise<void> {
    await userEvent.setup().click(screen.getByRole("button", { name: "Settings" }));
  }

  test("Settings: a pick and Set all to Random", async () => {
    const onChange = vi.fn<(c: Choices) => void>();
    render(<FightSettings code="K7Q2" choices={{ ...RANDOM, ult: "cw" }} onChange={onChange} />, options);
    await openSettings();
    const user = userEvent.setup();
    await user.click(within(screen.getByRole("radiogroup", { name: "Ecliptic Fireball" })).getByRole("radio", { name: "Two-way" }));
    assert.equal(onChange.mock.calls[0][0].fireball, "two");
    assert.equal(onChange.mock.calls[0][0].ult, "cw", "the other picks stay");
    await user.click(screen.getByRole("button", { name: "Set All to Random" }));
    assert.deepEqual(onChange.mock.calls[1][0], RANDOM);
  });

  test("Settings: a melee has no Ecliptic puddle pick, and a healer has one", async () => {
    useRoleStore.setState({ role: "M1" });
    render(<FightSettings code="K7Q2" choices={RANDOM} onChange={() => {}} />, options);
    await openSettings();
    assert.isNull(screen.queryByRole("radiogroup", { name: "Your Ecliptic puddles" }));
    assert.ok(screen.getByRole("radiogroup", { name: "Ecliptic Fireball" }));
    cleanup();
    useRoleStore.setState({ role: "H1" });
    render(<FightSettings code="K7Q2" choices={RANDOM} onChange={() => {}} />, options);
    await openSettings();
    assert.ok(screen.getByRole("radiogroup", { name: "Your Ecliptic puddles" }));
  });

  test("Settings: a weapon order moves with the arrow keys", async () => {
    const onChange = vi.fn<(c: Choices) => void>();
    render(<FightSettings code="K7Q2" choices={{ ...RANDOM, set1: "sword-axe-scythe" }} onChange={onChange} />, options);
    await openSettings();
    const card = screen.getByRole("listitem", { name: "Sword, number 1" });
    card.focus();
    await userEvent.setup().keyboard("{ArrowRight}");
    assert.equal(onChange.mock.calls[0][0].set1, "axe-sword-scythe");
  });

  test("Settings: on Random, the weapon cards show ? and do not move", async () => {
    render(<FightSettings code="K7Q2" choices={RANDOM} onChange={() => {}} />, options);
    await openSettings();
    assert.equal(screen.getAllByRole("listitem", { name: "Sword, order random" }).length, 2);
  });
});

describe("MechanicList", () => {
  /** The mechanics in Practice order. */
  // The list shows the drills of your role, H1 here: a healer plays no tank drill.
  const IN_ORDER = drillsFor(DRILLS, "H1");

  /** Draw the list along `axis`, in M11S, with the fourth mechanic on screen. */
  function showList(axis: "x" | "y", onPick = vi.fn()): HTMLElement {
    render(
      <MemoryRouter>
        <MechanicList axis={axis} current={IN_ORDER[3].id} onPick={onPick} />
      </MemoryRouter>,
      { fight: M11S },
    );
    return screen.getByRole("navigation", { name: "Mechanics" });
  }

  for (const axis of ["y", "x"] as const) {
    test(`the list (${axis}) links every mechanic, in Practice order, and marks the one on screen`, () => {
      const nav = showList(axis);
      const links = within(nav).getAllByRole("link");
      assert.deepEqual(
        links.map((a) => a.getAttribute("href")),
        IN_ORDER.map((d) => `/practice/${d.id}`),
      );
      for (const d of IN_ORDER) assert.ok(within(nav).getByText(d.title));
      // Each mechanic's square names what you do in it, for a pointer that rests on it.
      assert.ok(within(within(nav).getByRole("link", { name: /Raw Steel Trophy: Axe$/ })).getByTitle("Spread"));
      assert.deepEqual(
        links.filter((a) => a.getAttribute("aria-current") === "page").map((a) => a.getAttribute("href")),
        [`/practice/${IN_ORDER[3].id}`],
      );
      // One heading per phase.
      assert.equal(within(nav).getAllByRole("heading").length, 4);
    });

    test(`the list (${axis}): a click on a mechanic opens it`, () => {
      const onPick = vi.fn();
      const nav = showList(axis, onPick);
      fireEvent.click(within(nav).getByRole("link", { name: new RegExp(`${IN_ORDER[5].title}$`) }));
      assert.deepEqual(onPick.mock.calls, [[IN_ORDER[5].id]]);
    });
  }

  test("down the box, a button for each of the four phases scrolls the list to it", () => {
    const nav = showList("y");
    const buttons = within(screen.getByRole("navigation", { name: "Phases" })).getAllByRole("button");
    assert.deepEqual(
      buttons.map((b) => b.textContent),
      ["P1", "P2", "P3", "P4"],
    );
    assert.equal(buttons[2].title, "Phase 3: Arena Split");
    const scrolled = vi.spyOn(nav, "scrollTo");
    fireEvent.click(buttons[3]);
    assert.equal(scrolled.mock.calls.length, 1);
  });

  test("a tank sees a tank's own kinds in the list", () => {
    useRoleStore.setState({ role: "MT" });
    try {
      render(
        <MemoryRouter>
          <MechanicList axis="y" current="m-raw-axe" onPick={vi.fn()} />
        </MemoryRouter>,
        { fight: M11S },
      );
      const nav = screen.getByRole("navigation", { name: "Mechanics" });
      const row = (title: RegExp) => within(nav).getByRole("link", { name: title });
      assert.ok(within(row(/Raw Steel Trophy: Axe$/)).getByTitle("Shared Tank Buster"));
      assert.ok(within(row(/Raw Steel Trophy: Scythe$/)).getByTitle("Tank Buster"));
      assert.ok(within(row(/Meteorain: Second Set$/)).getByTitle("Tank Buster"));
      assert.ok(within(row(/Towers and Tether$/)).getByTitle("Tank Tower"));
      // Meteorain's first set keeps both kinds, as for everyone.
      assert.ok(within(row(/Meteorain: First Set$/)).getByTitle("Bait"));
      assert.ok(within(row(/Meteorain: First Set$/)).getByTitle("Wild Charge"));
    } finally {
      useRoleStore.setState({ role: "H1" });
    }
  });
});

describe("TimelinePicture", () => {
  const CARD = [...TIMELINE_CARDS].sort(inFightOrder)[0];
  const ROW = timelineRowOf(CARD) ?? -1;
  const CORRECT = CARD.build("H1").options.find((o) => o.correct)?.text ?? "";

  test("before the answer the coming rows hide their names; after it, they show", () => {
    const { rerender } = render(<TimelinePicture row={ROW} time={CARD.time} answered={false} correctName={CORRECT} />, { fight: M11S });
    assert.ok(screen.getByRole("list", { name: "Fight timeline" }));
    assert.isAbove(screen.getAllByText("? ? ?").length, 0);
    rerender(<TimelinePicture row={ROW} time={CARD.time} answered correctName={CORRECT} />);
    assert.lengthOf(screen.queryAllByText("? ? ?"), 0);
    assert.isAbove(screen.getAllByText(CORRECT.replace(/ again$/, "")).length, 0);
  });
});

describe("settings store", () => {
  test("saved settings that the app does not know fall back to the defaults", async () => {
    localStorage.setItem(
      "raid-drills-settings",
      JSON.stringify({ state: { secs: 7, pauseAtMechanics: "yes", choices: { m11s: { raw: "sword", ult: "cw" } }, speed: 3 }, version: 2 }),
    );
    await useSettingsStore.persist.rehydrate();
    const s = useSettingsStore.getState();
    assert.equal(s.secs, 6);
    assert.equal(s.pauseAtMechanics, false);
    assert.equal(choicesOf(s.choices[M11S.id], M11S).raw, "random");
    assert.equal(choicesOf(s.choices[M11S.id], M11S).ult, "cw");
    assert.equal(s.speed, 1);
  });

  test("each fight keeps its own picks", () => {
    useSettingsStore.getState().setChoices(M11S.id, { ...M11S.fullFight.random, ult: "ccw" });
    useSettingsStore.getState().setChoices("other", { ult: "cw" });
    assert.equal(choicesOf(useSettingsStore.getState().choices[M11S.id], M11S).ult, "ccw");
  });

  test("the store keeps the saved picks of a fight it has not loaded, for that fight to clean", async () => {
    localStorage.setItem("raid-drills-settings", JSON.stringify({ state: { choices: { later: { pick: "x" } } }, version: 2 }));
    await useSettingsStore.persist.rehydrate();
    assert.deepEqual(useSettingsStore.getState().choices.later, { pick: "x" });
    assert.deepEqual(choicesOf(undefined, M11S), M11S.fullFight.random);
  });
});
