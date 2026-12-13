// The styles page: every icon of icons.tsx is on it, so a new icon cannot be left off.
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, beforeAll, test } from "vitest";
import * as icons from "../../src/components/icons";
import { loadEveryFight } from "../../src/data/fights";
import { KINDS, type KindInfo, kindInfo } from "../../src/lib/kinds";
import { StylesPage } from "../../src/pages/StylesPage";
import type { DrillKind } from "../../src/types";
import { drawsIcon, iconShape, render } from "../render";

// The page waits for every fight's data. Loaded first, it draws at once.
beforeAll(async () => {
  await loadEveryFight();
});

/** A section of the page, found by its heading. */
const section = (name: string): HTMLElement => screen.getByRole("region", { name });

/** The names of the cards in a section, in order. */
const cardNames = (name: string): string[] =>
  within(section(name))
    .getAllByRole("heading", { level: 3 })
    .map((h) => h.textContent ?? "");

/** The card of an icon, found by its name. */
function card(name: string): HTMLElement {
  const found = screen.getAllByRole("listitem").find((li) => within(li).queryByRole("heading", { level: 3, name }));
  if (!found) throw new Error(`No card ${name}`);
  return found;
}

test("the styles page shows every icon of icons.tsx", () => {
  // TS note: Object.entries of a module gives each named export with its name. LucideIcon is only
  // a type, so it is not among them.
  const wanted = Object.entries(icons).map(([name, Icon]) => [name, iconShape(Icon as icons.LucideIcon)]);
  const { container } = render(<StylesPage />);
  const shown = new Set([...container.querySelectorAll("svg")].map((svg) => svg.innerHTML));
  for (const [name, shape] of wanted) assert.isTrue(shown.has(shape), `${name} is on the page`);
});

test("the styles page shows how an answer looks, with the site's own components", () => {
  render(<StylesPage />);
  for (const name of ["Answers Before You Answer", "Answers After You Answer", "Prompt Bar", "Last Answer", "Steps", "Rule", "Tally"])
    assert.ok(screen.getByRole("heading", { name }));
  assert.ok(screen.getByRole("button", { name: /Your incorrect pick.*Your pick/ }));
  assert.ok(screen.getByRole("list", { name: "Steps" }));
});

test("the styles page names every kind of mechanic and the boss's weapons", () => {
  render(<StylesPage />);
  // A role tower's card is the tanks' own: "Tank Tower".
  for (const [kind, { soakedBy }] of Object.entries(KINDS) as [DrillKind, KindInfo][])
    assert.isNotEmpty(screen.getAllByRole("heading", { name: kindInfo(kind, soakedBy && "Tank").name }));
  assert.deepEqual(cardNames("Towers"), ["Towers", "Knockback Tower", "Tank Tower"]);
  for (const name of ["Axe", "Scythe", "Sword"]) assert.ok(screen.getByRole("heading", { name }));
});

test("related kinds of mechanic sit together, under one heading", () => {
  render(<StylesPage />);
  assert.deepEqual(cardNames("Tethers"), ["Chains (Break Your Chains)", "Pair Tether"]);
});

test("a click on an icon's card opens it zoomed in, in a dialog named after it", async () => {
  render(<StylesPage />);
  await userEvent.click(screen.getByRole("button", { name: "Wild Charge" }));
  const dialog = screen.getByRole("dialog", { name: "Wild Charge" });
  assert.isTrue(drawsIcon(dialog.querySelector("svg"), icons.WildChargeIcon));
});

test("the styles page shows the tether beside the guide, short, stretched and another player's, and the head markers", () => {
  render(<StylesPage />);
  assert.deepEqual(cardNames("Lines on the Arena"), [
    "Guide",
    "Boss Turn",
    "Tether",
    "Stretched Tether",
    "Another Player's Tether",
    "Portal",
    "Your Portal, Off the Picture",
    "Stack Marker",
    "Spread Marker",
    "Meteor Marker",
    "Order Number",
    "Line to Stack In",
    "Another Player's Line",
  ]);
  // The arena's pieces have no role: they are checked by what they draw.
  const lines = section("Lines on the Arena");
  assert.ok(lines.querySelector(".tether.other"), "another player's tether");
  assert.ok(lines.querySelector(".stackmk"), "a stack marker");
  assert.ok(lines.querySelector(".target"), "a spread marker");
  assert.ok(lines.querySelector(".meteormk"), "a meteor marker");
  assert.ok(lines.querySelector(".linestack .stackarrows"), "a line stack, with its arrows");
  assert.ok(lines.querySelector(".turnarrow"), "the boss turn arrow");
  assert.ok(lines.querySelector(".tether:not(.stretched)"), "a red tether");
  assert.ok(lines.querySelector(".tether.stretched"), "a blue tether");
  assert.ok(lines.querySelector(".guide"), "a guide");
  assert.ok(screen.getByLabelText("Your portal, south half"), "your portal's mark at the picture's edge");
  assert.ok(lines.querySelector(".aoeband.faint"), "a faint line");
});

test("each marker on a player, and the line stack, lists the mechanics that draw it", () => {
  render(<StylesPage />);
  const used = (name: string) => card(name).textContent ?? "";
  // The weapons' Light Party Stack: the sword's lines from the boss through each healer.
  assert.include(used("Line to Stack In"), "Assault Evolved: Three Weapons");
  assert.include(used("Another Player's Line"), "Arena Split: Fire Breath");
  assert.include(used("Line to Stack In"), "Ultimate Trophy Weapons: Six Weapons");
  assert.include(used("Line to Stack In"), "Ecliptic Stampede: Two-way Fireball");
  // After Void Stardust: Crushing Comet's stack marker on a healer, or Comet's spread markers.
  assert.include(used("Stack Marker"), "Void Stardust into the Second Weapons");
  assert.include(used("Spread Marker"), "Void Stardust into the Second Weapons");
  assert.notInclude(used("Stack Marker"), "Assault Evolved", "the weapons put no stack marker on a player");
  assert.include(used("Meteor Marker"), "Meteorain: Second Set");
});

test("the styles page shows a rock's stages: whole, cracked, burning, exploding and gone", () => {
  render(<StylesPage />);
  assert.deepEqual(cardNames("Rocks"), ["Rock", "Cracked Rock", "Burning Rock", "Exploding Rock", "Gone"]);
  const rocks = section("Rocks");
  assert.equal(rocks.querySelectorAll("polygon.rock").length, 1);
  assert.equal(rocks.querySelectorAll("g.rock.broken").length, 1);
  assert.equal(rocks.querySelectorAll("g.rock.burning polyline").length, 6);
  // The burst: its four pieces around a flash, two motion lines past each.
  assert.equal(rocks.querySelectorAll("g.burst polygon").length, 4);
  assert.equal(rocks.querySelectorAll("g.burst polyline").length, 8);
  assert.equal(rocks.querySelectorAll("g.burst .flash").length, 1);
});

test("the styles page draws each standard attack, and the mark of an unknown size", () => {
  render(<StylesPage />);
  assert.deepEqual(cardNames("Standard Attacks"), [
    "Raidwide",
    "Line of Sight",
    "Circle",
    "Donut",
    "Cone",
    "Proteans",
    "Line",
    "Cross",
    "Half Arena",
    "Knockback Arrows",
    "Knocked Back",
    "Puddle",
    "Tower to Soak",
    "Size Unknown",
  ]);
  const attacks = section("Standard Attacks");
  assert.ok(attacks.querySelector(".unknown"), "the size unknown mark");
  assert.equal(attacks.querySelectorAll(".tower .soak .player").length, 2, "a tower shows one dot per player who soaks it");
});

test("proteans are eight cones, a knockback shows hollow arrows, and a tower one dot per player", () => {
  render(<StylesPage />);
  assert.equal(card("Proteans").querySelectorAll("polygon.aoe").length, 8, "eight cones");
  assert.equal(card("Knockback Arrows").querySelectorAll("polygon.push").length, 8, "eight hollow arrows");
  assert.equal(card("Knocked Back").querySelectorAll("polygon.push").length, 1, "one arrow, from you to where you land");
  assert.ok(card("Raidwide").querySelector(".raidwide .glow"), "a raidwide glows inside the arena's edge");
  assert.equal(card("Tower to Soak").querySelectorAll(".tower .soak .player").length, 2, "two dots on the ring");
});

test("the mechanic cards show their icons only, with no attack on the arena", () => {
  render(<StylesPage />);
  assert.notOk(card("Proteans (Clock Spots)").querySelector("svg.arena"));
});

test("the styles page has its own title, with no fight", () => {
  render(<StylesPage />);
  assert.equal(document.title, "Styles – FFXIV Raid Drills");
});

test("each category's card shows its square, with its seconds", () => {
  render(<StylesPage />);
  const cards = within(section("Categories of the Timeline")).getAllByRole("listitem");
  assert.lengthOf(cards, 7);
  for (const c of cards) assert.ok(within(c).getByText("12"));
});
