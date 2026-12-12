// The Learn pictures of every fight: each card has one, it hides the answer until you answer, its
// previews never look like the answer, its labels stay readable, and the party stands on it.

import { assert, describe, expect, test } from "vitest";
import { LearnPicture } from "../../../src/components/arena/LearnPicture";
import { WAYMARKS } from "../../../src/lib/arenaView";
import { DOT_R } from "../../../src/lib/drawSizes";
import type { FightData, Overlay, Picture, Preview, Role } from "../../../src/types";
import { FIGHT_DATA } from "../../fights";
import { closestApart, HALF_MARK } from "../../points";
import { staticMarkup } from "../../render";
import { rolesOf } from "../../roles";

/** A Learn picture of a fight as SVG text, drawn for `you` when given. */
const figSVG = (fight: FightData, f: Picture, answered: boolean, label: string, preview?: Preview, you?: Role): string =>
  staticMarkup(<LearnPicture fig={f} answered={answered} label={label} preview={preview} you={you} />, fight);

/* Labels (tags and player marks) as boxes, in arena units: [left, top, right, bottom]. */
type Box = [number, number, number, number];
const boxOf = (o: Overlay): Box | null => {
  if (o.t === "tag") {
    const w = o.text.length * 1.75 + 2.4;
    return [o.x - w / 2, o.y - 1.9, o.x + w / 2, o.y + 1.9];
  }
  if (o.t === "mark") return [o.x - 2.4, o.y - 2.4, o.x + 2.4, o.y + 2.4];
  return null;
};
const overlap = (a: Box, b: Box, pad: number): boolean => a[0] < b[2] - pad && b[0] < a[2] - pad && a[1] < b[3] - pad && b[1] < a[3] - pad;
/** Pictures where your mark stands under the boss on purpose, so it covers part of his dot, as
    "<fight> <card> <role>": in M11S a melee waits there in Ecliptic Stampede while the others take
    the tethers, and the melee go there for their Meteorain meteor markers (on every role's
    picture of it but the healers' and ranged', which show their own set). */
const UNDER_BOSS: ReadonlySet<string> = new Set([
  "m11s k-ecl-tether M1",
  "m11s k-ecl-tether M2",
  ...["M1", "M2", "MT", "OT"].map((s) => `m11s k-meteor-bait ${s}`),
]);
/** Whether a label's box reaches into the boss's round dot: the box's nearest point to his middle
    is inside the dot, by more than `pad`. */
const onDot = (b: Box, boss: { x: number; y: number }, pad: number): boolean => {
  const nx = Math.min(Math.max(boss.x, b[0]), b[2]);
  const ny = Math.min(Math.max(boss.y, b[1]), b[3]);
  return Math.hypot(nx - boss.x, ny - boss.y) < DOT_R - pad;
};
const WAYMARK_BOXES: Box[] = WAYMARKS.map((w) => {
  const r = w.sq ? 3 : 3.2;
  return [w.x - r, w.y - r, w.x + r, w.y + r];
});

describe.each(FIGHT_DATA)("$id", (fight) => {
  const { learnCards: LEARN_CARDS, pictures: LEARN_PICTURES } = fight;

  test("every Mechanics question has an arena picture for every role", () => {
    for (const item of LEARN_CARDS) {
      const make = LEARN_PICTURES[item.id];
      if (!make) throw new Error(`${item.id} has no picture`);
      for (const role of rolesOf(fight, item.id)) {
        const f = make(role),
          before = figSVG(fight, f, false, ""),
          after = figSVG(fight, f, true, "");
        assert.include(before, "<svg", item.id);
        assert.notInclude(before, 'class="zone correct"', `${item.id}: the answer shows before you answer`);
        if (f.answer?.length) assert.include(after, 'class="zone correct"', `${item.id}: the answer does not show after you answer`);
      }
    }
  });

  test("no two player marks stand on top of each other, before or after the answer", () => {
    // Each mark's middle: the others' text, and your mark's group (its own text sits at 0,0).
    const marksIn = (svg: string): number[][] => [
      ...[...svg.matchAll(/<text x="(-?[\d.]+)" y="(-?[\d.]+)">(?:MT|OT|H1|H2|M1|M2|R1|R2)<\/text>/g)]
        .map((m) => [Number(m[1]), Number(m[2])])
        .filter(([x, y]) => x !== 0 || y !== 0),
      ...[...svg.matchAll(/class="you" transform="translate\((-?[\d.]+) (-?[\d.]+)\)"/g)].map((m) => [Number(m[1]), Number(m[2])]),
    ];
    for (const item of LEARN_CARDS)
      for (const role of rolesOf(fight, item.id)) {
        const f = LEARN_PICTURES[item.id]?.(role);
        if (!f) continue;
        for (const answered of [false, true]) {
          const marks = marksIn(figSVG(fight, f, answered, "", undefined, role));
          // The answer picture shows all eight players; with fewer than two marks found, the search
          // above no longer matches the drawing, and the check below would pass on nothing.
          if (answered) assert.lengthOf(marks, 8, `${item.id} ${role}: the marks found on the answer picture`);
          assert.isAtLeast(closestApart(marks), HALF_MARK, `${item.id} ${role}`);
        }
      }
  });

  test("every answer has a preview, and no preview looks like the correct answer", () => {
    for (const item of LEARN_CARDS)
      for (const role of rolesOf(fight, item.id)) {
        const make = LEARN_PICTURES[item.id];
        if (!make) continue;
        const f = make(role),
          answers = item.build(role).options;
        assert.equal(f.options?.length, answers.length, `${item.id} ${role}: one preview for each answer`);
        f.options?.forEach((p, k) => {
          const svg = figSVG(fight, f, false, "", p);
          assert.notInclude(svg, 'class="zone correct"', `${item.id} answer ${k + 1}: a preview shows the green answer zone`);
          assert.isAbove(p.pieces.length + (p.zones?.length ?? 0), 0, `${item.id} answer ${k + 1}: the preview draws nothing`);
          if (p.zones?.length) assert.include(svg, 'class="zone pick"', item.id);
        });
      }
  });

  test("no label hides under a waymark or the boss, runs off the arena, or covers another label", () => {
    const problems: string[] = [];
    // A split arena's platforms reach past 0 and 100.
    const half = fight.arena.split?.halfWidth;
    for (const item of LEARN_CARDS)
      for (const role of rolesOf(fight, item.id)) {
        const make = LEARN_PICTURES[item.id];
        if (!make) continue;
        const f = make(role);
        const views: Array<[string, Overlay[]]> = [
          ["setup", [...f.overlays, ...(f.before ?? [])]],
          ["after", [...f.overlays, ...(f.after ?? [])]],
          ...(f.options ?? []).map((p, k): [string, Overlay[]] => [`answer ${k + 1}`, [...f.overlays, ...p.pieces]]),
        ];
        for (const [view, pieces] of views) {
          // TS note: flatMap with [] or [b] drops the nulls, and TypeScript knows the result is Box[].
          const boxes = pieces.flatMap((o) => {
            const b = boxOf(o);
            return b ? [b] : [];
          });
          const where = `${item.id} ${role} ${view}`;
          boxes.forEach((b, i) => {
            if (WAYMARK_BOXES.some((w) => overlap(b, w, 0.2))) problems.push(`${where}: a label under a waymark`);
            if (f.boss && onDot(b, f.boss, 0.2) && !UNDER_BOSS.has(`${fight.id} ${item.id} ${role}`))
              problems.push(`${where}: a label on the boss's dot`);
            if (f.split && half == null) problems.push(`${where}: a split picture in a fight with no split arena`);
            const [left, right] = f.split && half != null ? [50 - half, 50 + half] : [0, 100];
            if (b[0] < left - 0.5 || b[2] > right + 0.5 || b[1] < -0.5 || b[3] > 100.5) problems.push(`${where}: a label off the arena`);
            if (boxes.slice(i + 1).some((c) => overlap(b, c, 0.4))) problems.push(`${where}: two labels on top of each other`);
          });
        }
      }
    assert.deepEqual(problems, []);
  });

  test("every picture belongs to a Mechanics question", () => {
    const ids = new Set(LEARN_CARDS.map((m) => m.id));
    for (const id of Object.keys(LEARN_PICTURES)) assert.ok(ids.has(id), `${id} is not a Mechanics question`);
  });

  test("the pictures are the same every time, so the answer cannot move after you pick", () => {
    for (const item of LEARN_CARDS)
      for (const role of rolesOf(fight, item.id)) {
        const make = LEARN_PICTURES[item.id];
        if (make) assert.equal(figSVG(fight, make(role), true, ""), figSVG(fight, make(role), true, ""), item.id);
      }
  });

  test("every answer picture shows all eight players, you once in your glow, and no one is added before you answer", () => {
    for (const item of LEARN_CARDS)
      for (const role of rolesOf(fight, item.id)) {
        const f = LEARN_PICTURES[item.id]?.(role);
        if (!f) continue;
        const before = staticMarkup(<LearnPicture fig={f} answered={false} label={item.id} you={role} />, fight);
        const party = before.match(/data-layer="party">(.*?)<\/g><g data-layer="labels"/);
        if (!party) throw new Error(`${item.id} ${role}: no party layer found before the answer`);
        assert.notInclude(party[1], "mk", `${item.id} ${role}: before`);
        const after = figSVG(fight, f, true, item.id, undefined, role);
        const names = new Set([...after.matchAll(/<g class="mk [THD]">.*?<text[^>]*>(\w+)<\/text>/g)].map((m) => m[1]));
        for (const who of ["MT", "OT", "H1", "H2", "M1", "M2", "R1", "R2"])
          assert.isTrue(names.has(who), `${item.id} ${role}: ${who} on the answer picture`);
        // Your mark is in its glow, with the glow's dark edge (YouMark), and only yours.
        const yours = [
          ...after.matchAll(
            /<g class="you"[^>]*><rect class="youedge"[^>]*><\/rect><rect class="youglow"[^>]*><\/rect><g class="mk [THD]">.*?<text[^>]*>(\w+)<\/text>/g,
          ),
        ];
        assert.deepEqual(
          yours.map((m) => m[1]),
          [role],
          `${item.id} ${role}: your mark, once, in its glow`,
        );
      }
  });

  // The pictures were checked against the old site's drawing code when it was replaced. These
  // snapshots keep them the same from now on: a change to a picture shows up as a failed test.
  test("every Learn picture stays the same", () => {
    for (const item of LEARN_CARDS) {
      const f = LEARN_PICTURES[item.id]?.("H1");
      if (!f) continue;
      expect(figSVG(fight, f, false, item.id, undefined, "H1")).toMatchSnapshot(`${item.id} before`);
      expect(figSVG(fight, f, true, item.id, undefined, "H1")).toMatchSnapshot(`${item.id} after`);
    }
  });
});
