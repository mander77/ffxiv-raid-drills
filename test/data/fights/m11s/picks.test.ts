import { assert } from "vitest";
import { M11S } from "../../../../src/data/fights/m11s";
import { DRILLS, drillById } from "../../../../src/data/fights/m11s/drills";
import {
  buildFight,
  CHOICE_ROWS,
  type M11sBuild,
  type M11sChoices,
  m11sChoices,
  type Picks,
  RANDOM,
} from "../../../../src/data/fights/m11s/fight";
import { choicesText, parseChoices } from "../../../../src/lib/watch";
import { eachOf, fixedCodes } from "../../../codes";
import { eachFight, MANY_FIGHTS_TIMEOUT } from "../../../fights";
import { fightTest as test } from "../../../m11sCodes";

const segTitled = (f: M11sBuild, title: string) => {
  const seg = f.segs.find((x) => x.title.startsWith(title));
  if (!seg) throw new Error(`no stretch ${title}`);
  return seg;
};
const WEAPON = new Set(["axe", "sword", "scythe"]);
/** The weapons in the order the boss takes them, read from the step answers ("Axe, east: ..."). */
const orderIn = (steps: Array<{ answer: readonly string[] }>): string =>
  steps.map((st) => st.answer[0].split(",")[0].toLowerCase()).join("-");

/* What the arena shows for each pick, read from the built scenes, not only from f.picks. */
const SHOWS: { [K in keyof Picks]: (f: M11sBuild, v: string) => boolean } = {
  raw: (f, v) => f.segs[0].title.toLowerCase() === `raw steel trophy: ${v}`,
  void: (f, v) => /Comet/.test(segTitled(f, "Void Stardust into").scene.steps[4].question) === (v === "spread"),
  set1: (f, v) => orderIn(segTitled(f, "Assault Evolved").scene.steps) === v,
  // The Void Stardust stretch asks for the first weapon, then the puddles, then all three weapons.
  set2: (f, v) =>
    orderIn(segTitled(f, "Void Stardust into").scene.steps.slice(5)) === v &&
    segTitled(f, "Void Stardust into").scene.steps[0].answer[0].startsWith(`The ${v.split("-")[0]},`),
  // The first of the six weapons spawns south and slightly west for clockwise, slightly east otherwise.
  ult: (f, v) => {
    const o = segTitled(f, "Ultimate Trophy Weapons").scene.overlays.find((x) => x.spawn === 0 && WEAPON.has(x.t));
    return Boolean(o && "x" in o && o.x < 50 === (v === "cw"));
  },
  // The first Fire Breath round asks a tether player to stretch it, and the second round does not.
  tether: (f, v) =>
    f.segs
      .filter((seg) => seg.drills[0] === "m-split-fire")
      .map((seg) => /tether/.test(seg.scene.steps[seg.scene.steps.length - 1].question))
      .join() === (v === "first" ? "true,false" : "false,true"),
  fireball: (f, v) => {
    const seg = f.segs.find((x) => x.drills[0] === "m-ecl-two" || x.drills[0] === "m-ecl-four");
    return Boolean(seg && seg.drills[0] === `m-ecl-${v}` && seg.title.endsWith(v === "four" ? "Four-way Fireball" : "Two-way Fireball"));
  },
  // The proximity AoEs land in the two corners the pick names, as the markers come.
  meteors: (f, v) => {
    const dots = (
      segTitled(f, f.picks.wall === "none" ? "Ecliptic Stampede: Towers and Tether" : "Ecliptic Stampede: Puddles").scene.steps[1].cue ?? []
    ).flatMap((o) => (o.t === "aoe" ? [o.x < 50 === o.y < 50] : []));
    return dots.length === 2 && dots.every((nwOrSe) => nwOrSe === (v === "nw-se"));
  },
  // The fireball says which wall you dropped your puddles on, and the puddle drops walk along it.
  // With no puddles, you go under the boss, and the fireball says where your tether ended.
  wall: (f, v) =>
    v === "none"
      ? segTitled(f, "Ecliptic Stampede: Towers and Tether").scene.steps[1].answer[0].startsWith("Under the boss") &&
        Boolean(
          f.segs.find((seg) => /^m-ecl-(two|four)$/.test(seg.drills[0]))?.scene.setup.some((line) => line.startsWith("You took a tether")),
        )
      : Boolean(
          f.segs
            .find((seg) => /^m-ecl-(two|four)$/.test(seg.drills[0]))
            ?.scene.setup.some((line) => line.includes(`${v.toUpperCase()} wall`)),
        ) && segTitled(f, "Ecliptic Stampede: Puddles").scene.steps[1].answer[0].includes(`${v} wall`),
};

test("each choice gives the chosen pattern, and the arena shows every pick, in every fight", { timeout: MANY_FIGHTS_TIMEOUT }, ({
  fights,
}) => {
  // The fixture's fights hold each value of every pick, chosen and from Random (fight.test.ts
  // checks it), for both healers.
  for (const role of ["H1", "H2"] as const)
    eachFight(fights(role), (f) => {
      for (const row of CHOICE_ROWS) {
        const v = f.picks[row.key],
          chosen = f.choices[row.key];
        if (chosen !== "random") assert.equal(v, chosen, `${row.label} = ${chosen}: the fight reports another pick`);
        assert.ok(SHOWS[row.key](f, v), `${row.label} = ${v}: the arena does not show it`);
      }
    });
});

test("Random still gives every pattern", { timeout: MANY_FIGHTS_TIMEOUT }, ({ fights }) => {
  // One set of fights, read for every pick: each fight holds a value for each of them.
  const random = fights("H1").filter((c) => c.choices === RANDOM);
  for (const row of CHOICE_ROWS) {
    const seen = new Set(random.map((c) => c.fight.picks[row.key]));
    assert.sameMembers(
      [...seen],
      row.options.map(([v]) => v),
      `${row.label}: Random never gave some values`,
    );
  }
});

// Your Ecliptic wall follows from where the proximity AoEs land and who is marked with you, so
// these two picks can change each other.
const COUPLED = new Set(["meteors", "wall"]);

/** The fixed codes the choice tests build: together their fights with Random picks hold every value
    of every pick (the next test checks it). */
const CHOICE_CODES = fixedCodes(20);

test("a choice changes only its own part: the rest still comes from the fight code", { timeout: MANY_FIGHTS_TIMEOUT }, () => {
  const plains: M11sBuild[] = [];
  eachOf(CHOICE_CODES, (code) => {
    const plain = buildFight("H1", code);
    plains.push(plain);
    for (const row of CHOICE_ROWS)
      for (const [v] of row.options) {
        const f = buildFight("H1", code, { ...RANDOM, [row.key]: v });
        for (const other of CHOICE_ROWS)
          if (other.key !== row.key && !(COUPLED.has(other.key) && COUPLED.has(row.key)))
            assert.equal(f.picks[other.key], plain.picks[other.key], `${code}: choosing ${row.key} changed ${other.key}`);
      }
  });
  // The codes reach every value of every pick, so each choice replaces each value it can.
  for (const row of CHOICE_ROWS)
    assert.sameMembers(
      [...new Set(plains.map((f) => f.picks[row.key]))],
      row.options.map(([v]) => v),
      `${row.label}: the codes miss a value`,
    );
  // The same code and choice always build the same fight.
  for (const row of CHOICE_ROWS)
    for (const [v] of row.options) {
      const c: M11sChoices = { ...RANDOM, [row.key]: v };
      assert.deepEqual(buildFight("H1", CHOICE_CODES[0], c).picks, buildFight("H1", CHOICE_CODES[0], c).picks);
    }
});

test("Step by step drills follow the picks that fit them", () => {
  const orders = CHOICE_ROWS.find((r) => r.key === "set1")?.options.map(([o]) => o) ?? [];
  assert.lengthOf(orders, 6);
  for (const o of orders) {
    assert.equal(orderIn(drillById("m-assault").build("H1", null, o).steps), o, `Assault Evolved follows ${o}`);
    assert.equal(orderIn(drillById("m-void").build("H2", "spread", o).steps.slice(5)), o, `Void Stardust's second set follows ${o}`);
  }
  for (const dir of ["cw", "ccw"]) {
    const first = drillById("m-ultimate")
      .build("H1", null, dir)
      .overlays.find((x) => x.spawn === 0 && WEAPON.has(x.t));
    assert.ok(first && "x" in first && first.x < 50 === (dir === "cw"), `Ultimate follows ${dir}`);
  }
  // Every pick a drill follows is a real one, and a followed variant takes that pick's values.
  for (const m of DRILLS)
    if (m.follows) {
      for (const k of [m.follows.variant, m.follows.pick])
        if (k)
          assert.ok(
            CHOICE_ROWS.some((r) => r.key === k),
            `${m.id} follows an unknown pick ${k}`,
          );
      const row = CHOICE_ROWS.find((r) => r.key === m.follows?.variant);
      if (row)
        assert.sameMembers(
          m.variants ?? [],
          row.options.map(([v]) => v),
          `${m.id}: its variants are the pick's values`,
        );
    }
});

test("Ecliptic: a healer gets the north wall only in the pattern that sends them there", () => {
  eachOf(CHOICE_CODES, (code) => {
    assert.equal(buildFight("H1", code, { ...RANDOM, wall: "north" }).picks.meteors, "ne-sw");
    assert.equal(buildFight("H2", code, { ...RANDOM, wall: "north" }).picks.meteors, "nw-se");
    // A proximity AoE pick that cannot give the north wall gives way to the wall pick.
    assert.equal(buildFight("H1", code, { ...RANDOM, wall: "north", meteors: "nw-se" }).picks.wall, "north");
  });
});

test("a fight link carries the choices", () => {
  const c: M11sChoices = { ...RANDOM, raw: "scythe", set2: "scythe-sword-axe", ult: "ccw", wall: "north" };
  assert.equal(choicesText(CHOICE_ROWS, c), "raw=scythe,set2=scythe-sword-axe,ult=ccw,wall=north");
  assert.deepEqual(parseChoices(M11S, choicesText(CHOICE_ROWS, c)), c);
  assert.equal(choicesText(CHOICE_ROWS, RANDOM), "");
  assert.deepEqual(parseChoices(M11S, ""), RANDOM);
  // Unknown parts and values from a hand-edited link become Random.
  assert.deepEqual(parseChoices(M11S, "raw=hammer,ult=cw,bogus=1"), { ...RANDOM, ult: "cw" });
  // An order must hold each weapon once.
  assert.deepEqual(parseChoices(M11S, "set1=axe-axe-sword,set2=sword"), RANDOM);
});

test("a saved setting or an old Watch link with the removed Heartbreak Kick pick still opens, without it", () => {
  // The pick was "kick": "party" or "tanks". It is no row any more, so cleaning drops it.
  assert.notInclude(
    CHOICE_ROWS.map((r) => r.key),
    "kick",
  );
  assert.deepEqual(parseChoices(M11S, "raw=axe,kick=tanks"), { ...RANDOM, raw: "axe" });
  // A saved setting is cleaned the same way when it is read (choicesOf in stores/settings.ts).
  assert.deepEqual(M11S.fullFight.clean({ ...RANDOM, ult: "cw", kick: "party" }), { ...RANDOM, ult: "cw" });
  assert.deepEqual(m11sChoices({ kick: "tanks" }), RANDOM);
  // The fight builds from the cleaned picks, and the link it gives back no longer names the pick.
  const c = parseChoices(M11S, "kick=party");
  assert.notInclude(choicesText(CHOICE_ROWS, c), "kick");
  assert.ok(buildFight("H1", "K7Q2", m11sChoices(c)).segs.some((seg) => seg.title === "Heartbreak Kick"));
});

test("saved or linked picks keep only values their row lists", () => {
  assert.deepEqual(m11sChoices(null), RANDOM);
  assert.deepEqual(parseChoices(M11S, "raw=axe,set1=axe-sword-scythe,ult=sideways,nope=1"), {
    ...RANDOM,
    raw: "axe",
    set1: "axe-sword-scythe",
  });
});
