// The Timeline cards, made from the timeline: what comes next, and which raidwide comes next.

import { phaseNear, tlAbilities } from "../../../../lib/fightBuild";
import { shuffle } from "../../../../lib/random";
import { nearClock, sec } from "../../../../lib/time";
import type { Ability, QuizItem, TimelineRow } from "../../../../types";
import { ABILITIES } from "../abilities";
import { TIMELINE } from "../timeline";

/* ---------- generated timeline questions ---------- */
/** The abilities that row i of the timeline covers. */
const rowAbilities = (i: number): Ability[] => tlAbilities(ABILITIES, TIMELINE, i);
/** A row's raidwide: its first raid damage in the ability list, if it has one. It may come after
    the boss's cast that starts the row (the Dance of Domination hits, Mammoth Meteor x2). */
const raidwideOf = (i: number): Ability | undefined => rowAbilities(i).find((a) => a.cats.includes("raid"));
const isRaidwide = (i: number): boolean => raidwideOf(i) !== undefined;
/** Whether row i's raidwide comes after the row starts, so it is still to come just after it. */
const raidwideLater = (i: number): boolean => {
  const hit = raidwideOf(i);
  return hit !== undefined && hit !== rowAbilities(i)[0];
};
// Each raidwide name once. Crown of Arcadia happens six times, so the Set removes the repeats.
const RAIDWIDE_NAMES = [...new Set(TIMELINE.filter((_e, i) => isRaidwide(i)).map((e) => e.n))];
/** Rows whose names point back to an earlier row (the second time, the second set), with the row
    they point back to. Before that row has happened, such a name gives the answer away as
    incorrect, so it is not offered as an incorrect answer. */
const POINTS_BACK: Record<string, string> = {
  "Raw Steel Trophy (Second Time)": "Raw Steel Trophy (Axe or Scythe)",
  "Assault Evolved (Second Set)": "Trophy Weapons, Then Assault Evolved",
  "Void Stardust (Second Time)": "Trophy Weapons and Void Stardust",
  "Great Wall of Fire (Second Time)": "Great Wall of Fire",
};
/** Whether row e can be an incorrect answer on the card for row i: anything, except a name that
    points back to a row that has not happened yet. */
export const canOffer = (e: TimelineRow, i: number): boolean => {
  const first = POINTS_BACK[e.n];
  return first === undefined || TIMELINE.findIndex((x) => x.n === first) <= i;
};
/** A next-raidwide card: it is just after `after` (at `time`, during row i), and row j's raidwide
    comes next. j is i when row i's own raidwide is still to come. */
function raidwideCard(id: string, order: number, i: number, after: string, time: string, j: number): QuizItem {
  return {
    id,
    order,
    phase: phaseNear(ABILITIES, sec(time)),
    time,
    build: (role) => {
      const correct = TIMELINE[j],
        between = TIMELINE.slice(i + 1, j);
      const others = shuffle(RAIDWIDE_NAMES.filter((n) => n !== correct.n)).slice(0, 3);
      // A row named for the boss's cast: say which hit is the raidwide.
      const hit = raidwideLater(j) ? ["Its raidwide is the " + raidwideOf(j)?.name + "."] : [];
      const when =
        j === i
          ? [correct.n + " is not over yet: its raidwide comes soon.", ...hit, "Have a mitigation ready for it."]
          : between.length === 0
            ? [correct.n + " is next, and it comes soon.", ...hit, "Have a mitigation ready for it."]
            : between.length <= 2
              ? [correct.n + " is the next raidwide.", ...hit, "First comes " + between.map((e) => e.n).join(", then ") + "."]
              : [
                  correct.n + " is the next raidwide.",
                  ...hit,
                  between.length + " mechanics come first, starting with " + between[0].n + ".",
                ];
      // Crown of Arcadia often comes again. "again" says the same raidwide repeats, so the
      // answer does not read as the one that just happened.
      return {
        prompt: "It is just after " + after + " (" + time + "). Which raidwide comes next, so you can plan a mitigation for it?",
        options: [{ t: correct.n + (j > i && correct.n === after ? " again" : ""), correct: true }, ...others.map((n) => ({ t: n }))],
        why: [...when, ...correct.job(role)],
        rule: ["Know the next raidwide and whether it is soon, so your mitigation is ready."],
      };
    },
  };
}
export const TIMELINE_CARDS: QuizItem[] = [];
TIMELINE.slice(0, -1).forEach((ev, i) => {
  TIMELINE_CARDS.push({
    id: "n-" + i,
    order: i,
    phase: phaseNear(ABILITIES, sec(ev.t)),
    time: ev.t,
    build: (role) => {
      const correct = TIMELINE[i + 1];
      const names = new Set([correct.n, ev.n]);
      const picks: TimelineRow[] = [];
      shuffle(TIMELINE.slice()).forEach((e) => {
        if (picks.length < 3 && !names.has(e.n) && canOffer(e, i)) {
          names.add(e.n);
          picks.push(e);
        }
      });
      return {
        prompt: ev.n + " (" + ev.t + ") just happened. What comes next?",
        options: [{ t: correct.n, correct: true }, ...picks.map((p) => ({ t: p.n }))],
        why: ["Next is " + correct.n + " at " + correct.t + ".", ...correct.job(role)],
        rule: ["Know the next thing, and you know how long you have."],
      };
    },
  });
  /* The next raidwide, by name only. Knowing which one comes next and whether it is soon is
     enough to plan a mitigation. The exact time is not asked. */
  const next = TIMELINE.findIndex((_e, x) => x > i && isRaidwide(x));
  const hit = raidwideOf(i);
  if (hit !== undefined && raidwideLater(i)) {
    // Just after the boss's cast, the row's own raidwide is still to come. A second card asks
    // what comes after it, at its last hit.
    TIMELINE_CARDS.push(raidwideCard("r-" + i, i + 0.5, i, ev.n, ev.t, i));
    const end = hit.hit?.times?.at(-1)?.t ?? hit.t;
    if (next > i) TIMELINE_CARDS.push(raidwideCard("h-" + i, i + 0.75, i, "the " + hit.name, nearClock(end), next));
  } else if (next > i) TIMELINE_CARDS.push(raidwideCard("r-" + i, i + 0.5, i, ev.n, ev.t, next));
});

/* ---------- the chips over a Learn card ---------- */
