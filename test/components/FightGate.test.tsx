// FightGate, with two fights: M11S and a made-up test fight (test/fixtures/testFight). Each
// fight's pages open from its own address, and an unknown fight opens Home.
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import { assert, beforeAll, test, vi } from "vitest";
import { App } from "../../src/App";
import type { FightData } from "../../src/data/fights/types";
import { renderAt, stubScreenMatrix, where } from "../render";

vi.mock("../../src/data/fights", async () => {
  const { M11S } = await import("../../src/data/fights/m11s");
  const { TEST_FIGHT } = await import("../fixtures/testFight");
  const FIGHTS: readonly FightData[] = [M11S, TEST_FIGHT];
  return { FIGHTS, fightById: (id: string | undefined) => FIGHTS.find((f) => f.id === id) };
});

beforeAll(stubScreenMatrix);
const open = (path: string) => renderAt(path, <App />);

test("every tab of the test fight opens from its own address, with its links inside the fight", async () => {
  open("/test");
  assert.ok(screen.getByRole("img", { name: "Test Spread on the arena" }), "Home shows the fight's own picture");
  const tabs = within(screen.getAllByRole("navigation", { name: "Tabs" })[0]).getAllByRole("link");
  assert.deepEqual(
    tabs.map((a) => a.getAttribute("href")),
    ["/test", "/test/learn", "/test/practice", "/test/timeline", "/test/pressure", "/test/sheet"],
  );
  cleanup();
  open("/test/learn");
  assert.ok(await screen.findByText("Test Spread: where do you go?"));
  assert.equal(where(), "/test/learn/t-learn");
  cleanup();
  open("/test/practice");
  assert.ok((await screen.findAllByText("Click your test spot.")).length > 0);
  assert.match(where(), /^\/test\/practice\/t-spread\/[A-Z0-9]{4}$/);
  cleanup();
  open("/test/timeline");
  await waitFor(() => assert.equal(where(), "/test/timeline/n-0"));
  cleanup();
  open("/test/sheet");
  assert.ok(await screen.findByRole("link", { name: "Test guide" }));
  cleanup();
  open("/test/pressure");
  assert.ok(await screen.findByRole("button", { name: "Start" }));
});

test("an unknown fight opens the fight list", () => {
  open("/nope/learn");
  assert.equal(where(), "/");
  assert.ok(screen.getByRole("heading", { name: "Pick a Fight" }));
});
