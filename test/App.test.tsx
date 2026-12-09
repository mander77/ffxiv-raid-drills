// App: a fight page's own file starts to load beside the fight's data, not after it.
import { screen } from "@testing-library/react";
import { assert, beforeAll, test, vi } from "vitest";
import type { FightEntry } from "../src/data/fights";
import { stubScreenMatrix } from "./render";
import { renderAppAt } from "./renderApp";

// TS note: vi.hoisted makes a value the hoisted vi.mock factories below can read.
const started = vi.hoisted(() => ({ practice: false }));

// The Practice page's file, which records when it starts to load.
vi.mock("../src/pages/PracticePage", () => {
  started.practice = true;
  return { PracticePage: () => <p>Practice page</p> };
});

// One fight, whose data never arrives.
vi.mock("../src/data/fights", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/data/fights")>();
  const waiting: FightEntry = { ...real.FIGHTS[0], id: "waiting", load: () => new Promise(() => {}) };
  const FIGHTS: readonly FightEntry[] = [waiting];
  return { ...real, FIGHTS, fightById: (id: string | undefined) => FIGHTS.find((f) => f.id === id) };
});

beforeAll(stubScreenMatrix);

test("a fight page's file starts to load while the fight's data is still on its way", async () => {
  await renderAppAt("/practice");
  await vi.waitFor(() => assert.isTrue(started.practice));
  assert.isNull(screen.queryByText("Practice page"), "the page waits for the fight's data");
});
