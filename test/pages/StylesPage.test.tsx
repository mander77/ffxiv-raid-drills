// The styles page: every icon of icons.tsx is on it, so a new icon cannot be left off.
import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, beforeAll, test } from "vitest";
import * as icons from "../../src/components/icons";
import { KINDS } from "../../src/components/MechanicIcon";
import { loadEveryFight } from "../../src/data/fights";
import { StylesPage } from "../../src/pages/StylesPage";
import { render } from "../render";

// The page waits for every fight's data. Loaded first, it draws at once.
beforeAll(async () => {
  await loadEveryFight();
});

/** The lucide class of an icon, "lucide-check" for the check mark: what tells two icons apart. */
function lucideClass(Icon: icons.LucideIcon): string {
  const { container } = render(<Icon />);
  const name = [...(container.querySelector("svg")?.classList ?? [])].find((c) => c.startsWith("lucide-"));
  cleanup();
  assert.ok(name, "an icon has a lucide- class");
  return name;
}

test("the styles page shows every icon of icons.tsx", () => {
  // TS note: Object.entries of a module gives each named export with its name. LucideIcon is only
  // a type, so it is not among them.
  const wanted = Object.entries(icons).map(([name, Icon]) => [name, lucideClass(Icon as icons.LucideIcon)]);
  const { container } = render(<StylesPage />);
  for (const [name, cls] of wanted) assert.ok(container.querySelector(`svg.${cls}`), `${name} is on the page`);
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
  for (const { name } of Object.values(KINDS)) assert.ok(screen.getByRole("heading", { name }));
  for (const name of ["Axe", "Scythe", "Sword"]) assert.ok(screen.getByRole("heading", { name }));
});

test("related kinds of mechanic sit together, under one heading", () => {
  render(<StylesPage />);
  const tethers = screen.getByRole("heading", { level: 2, name: "Tethers" }).closest("section");
  assert.ok(tethers);
  const names = [...tethers.querySelectorAll("h3")].map((h) => h.textContent);
  assert.deepEqual(names, ["Chains (Break Your Chains)", "Pair Tether"]);
});

test("a click on an icon's card opens it zoomed in, in a dialog named after it", async () => {
  render(<StylesPage />);
  await userEvent.click(screen.getByRole("button", { name: "Wild Charge" }));
  const dialog = screen.getByRole("dialog", { name: "Wild Charge" });
  assert.ok(dialog.querySelector("svg.lucide-wild-charge"));
});

test("the styles page shows the tether beside the guide, short, stretched and another player's, and the head markers", () => {
  render(<StylesPage />);
  const lines = screen.getByRole("heading", { level: 2, name: "Lines on the Arena" }).closest("section");
  assert.ok(lines);
  assert.deepEqual(
    [...lines.querySelectorAll("h3")].map((h) => h.textContent),
    [
      "Guide",
      "Boss Turn",
      "Tether",
      "Stretched Tether",
      "Another Player's Tether",
      "Portal",
      "Stack Marker",
      "Spread Marker",
      "Meteor Marker",
      "Order Number",
      "Line to Stack In",
      "Another Player's Line",
    ],
  );
  assert.ok(lines.querySelector(".tether.other"), "another player's tether");
  assert.ok(lines.querySelector(".stackmk"), "a stack marker");
  assert.ok(lines.querySelector(".target"), "a spread marker");
  assert.ok(lines.querySelector(".meteormk"), "a meteor marker");
  assert.ok(lines.querySelector(".linestack .stackarrows"), "a line stack, with its arrows");
  assert.ok(lines.querySelector(".turnarrow"), "the boss turn arrow");
  assert.ok(lines.querySelector(".tether:not(.stretched)"), "a red tether");
  assert.ok(lines.querySelector(".tether.stretched"), "a blue tether");
  assert.ok(lines.querySelector(".guide"), "a guide");
  assert.ok(lines.querySelector(".aoeband.faint"), "a faint line");
});

test("each marker on a player, and the line stack, lists the mechanics that draw it", () => {
  render(<StylesPage />);
  const used = (name: string) => screen.getByRole("heading", { level: 3, name }).closest("li")?.textContent ?? "";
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
  const rocks = screen.getByRole("heading", { level: 2, name: "Rocks" }).closest("section");
  assert.ok(rocks);
  assert.deepEqual(
    [...rocks.querySelectorAll("h3")].map((h) => h.textContent),
    ["Rock", "Cracked Rock", "Burning Rock", "Exploding Rock", "Gone"],
  );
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
  const attacks = screen.getByRole("heading", { level: 2, name: "Standard Attacks" }).closest("section");
  assert.ok(attacks);
  assert.deepEqual(
    [...attacks.querySelectorAll("h3")].map((h) => h.textContent),
    [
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
    ],
  );
  assert.ok(attacks.querySelector(".unknown"), "the size unknown mark");
  assert.equal(attacks.querySelectorAll(".tower .soak .player").length, 2, "a tower shows one dot per player who soaks it");
});

test("proteans are eight cones, a knockback shows hollow arrows, and a tower one dot per player", () => {
  render(<StylesPage />);
  const card = (name: string) => screen.getByRole("heading", { level: 3, name }).closest("li");
  const proteans = card("Proteans");
  assert.equal(proteans?.querySelectorAll("polygon.aoe").length, 8, "eight cones");
  assert.equal(card("Knockback Arrows")?.querySelectorAll("polygon.push").length, 8, "eight hollow arrows");
  assert.equal(card("Knocked Back")?.querySelectorAll("polygon.push").length, 1, "one arrow, from you to where you land");
  assert.ok(card("Raidwide")?.querySelector(".raidwide .glow"), "a raidwide glows inside the arena's edge");
  assert.equal(card("Tower to Soak")?.querySelectorAll(".tower .soak .player").length, 2, "two dots on the ring");
});

test("the mechanic cards show their icons only, with no attack on the arena", () => {
  render(<StylesPage />);
  const card = screen.getByRole("heading", { level: 3, name: "Proteans (Clock Spots)" }).closest("li");
  assert.notOk(card?.querySelector("svg.arena"));
});

test("the styles page has its own title, with no fight", () => {
  render(<StylesPage />);
  assert.equal(document.title, "Styles – FFXIV Raid Drills");
});

test("each category's square shows its seconds on the category's fill, in its foreground colour", () => {
  render(<StylesPage />);
  const squares = [...document.querySelectorAll("[data-secs]")].filter((s) => s.className.includes("bg-cat-"));
  assert.lengthOf(squares, 7);
  for (const s of squares) {
    assert.equal(s.textContent, "12");
    assert.match(s.className, /bg-cat-(\w+) text-cat-\1-foreground/);
  }
});
