// The Timeline cards, made from a fight's timeline and ability list: what comes next, and which
// raidwide comes next. Every fight builds them the same way, so its data needs no code for them.

import type { Ability, Phase, QuizItem, TimelineRow } from "../types";
import { phaseNear, tlAbilities } from "./fightBuild";
import { shuffle } from "./random";
import { nearClock, sec } from "./time";

/** The ids of the Timeline cards: "n-<row>", row <row> just happened, what comes next;
    "r-<row>", the same moment, which raidwide comes next; "h-<row>", the raidwide in row <row>
    just hit, which raidwide comes next. timelineRowOf reads them back. */
const ID = { next: "n-", raidwide: "r-", afterHit: "h-" } as const;

/** The timeline row a Timeline card asks about, or null for any other card. */
export function timelineRowOf(item: QuizItem): number | null {
  const m = /^[nrh]-(\d+)$/.exec(item.id);
  return m ? Number(m[1]) : null;
}

/** Whether row e can be an incorrect answer on the card for row i: anything, except a row whose
    `after` names a row that has not happened yet. Before that row, such a name ("the second
    time") gives the answer away as incorrect. */
export function canOffer(timeline: readonly TimelineRow[], e: TimelineRow, i: number): boolean {
  return e.after === undefined || timeline.findIndex((x) => x.name === e.after) <= i;
}

/** Every Timeline card of a fight, in timeline order: for each row but the last, the
    next-mechanic card, then the next-raidwide cards. */
export function timelineCards(abilities: readonly (Ability & { phase: Phase })[], timeline: readonly TimelineRow[]): QuizItem[] {
  /** The abilities that row i of the timeline covers. */
  const rowAbilities = (i: number): Ability[] => tlAbilities(abilities, timeline, i);
  /** A row's raidwide: its first raid damage in the ability list, if it has one. It may come
      after the boss's cast that starts the row. */
  const raidwideOf = (i: number): Ability | undefined => rowAbilities(i).find((a) => a.cats.includes("raid"));
  const isRaidwide = (i: number): boolean => raidwideOf(i) !== undefined;
  /** Whether row i's raidwide comes after the row starts, so it is still to come just after it. */
  const raidwideLater = (i: number): boolean => {
    const hit = raidwideOf(i);
    return hit !== undefined && hit !== rowAbilities(i)[0];
  };
  // Each raidwide name once: a raidwide that happens several times is offered once.
  const raidwideNames = [...new Set(timeline.filter((_e, i) => isRaidwide(i)).map((e) => e.name))];

  /** A next-raidwide card: it is just after `after` (at `time`, during row i), and row j's
      raidwide comes next. j is i when row i's own raidwide is still to come. */
  function raidwideCard(id: string, order: number, i: number, after: string, time: string, j: number): QuizItem {
    return {
      id,
      order,
      phase: phaseNear(abilities, sec(time)),
      time,
      build: (role) => {
        const correct = timeline[j],
          between = timeline.slice(i + 1, j);
        const others = shuffle(raidwideNames.filter((n) => n !== correct.name)).slice(0, 3);
        // A row named for the boss's cast: say which hit is the raidwide.
        const hit = raidwideLater(j) ? [`Its raidwide is the ${raidwideOf(j)?.name}.`] : [];
        const when =
          j === i
            ? [`${correct.name} is not over yet: its raidwide comes soon.`, ...hit, "Have a mitigation ready for it."]
            : between.length === 0
              ? [`${correct.name} is next, and it comes soon.`, ...hit, "Have a mitigation ready for it."]
              : between.length <= 2
                ? [`${correct.name} is the next raidwide.`, ...hit, `First comes ${between.map((e) => e.name).join(", then ")}.`]
                : [
                    `${correct.name} is the next raidwide.`,
                    ...hit,
                    `${between.length} mechanics come first, starting with ${between[0].name}.`,
                  ];
        // A raidwide that comes again: "again" says the same raidwide repeats, so the answer
        // does not read as the one that just happened.
        return {
          prompt: `It is just after ${after} (${time}). Which raidwide comes next, so you can plan a mitigation for it?`,
          options: [
            { text: correct.name + (j > i && correct.name === after ? " again" : ""), correct: true },
            ...others.map((n) => ({ text: n })),
          ],
          why: [...when, ...correct.job(role)],
          rule: ["Know the next raidwide and whether it is soon, so your mitigation is ready."],
        };
      },
    };
  }

  const cards: QuizItem[] = [];
  timeline.slice(0, -1).forEach((ev, i) => {
    cards.push({
      id: ID.next + i,
      order: i,
      phase: phaseNear(abilities, sec(ev.time)),
      time: ev.time,
      build: (role) => {
        const correct = timeline[i + 1];
        const names = new Set([correct.name, ev.name]);
        const picks: TimelineRow[] = [];
        shuffle(timeline.slice()).forEach((e) => {
          if (picks.length < 3 && !names.has(e.name) && canOffer(timeline, e, i)) {
            names.add(e.name);
            picks.push(e);
          }
        });
        return {
          prompt: `${ev.name} (${ev.time}) just happened. What comes next?`,
          options: [{ text: correct.name, correct: true }, ...picks.map((p) => ({ text: p.name }))],
          why: [`Next is ${correct.name} at ${correct.time}.`, ...correct.job(role)],
          rule: ["Know the next thing, and you know how long you have."],
        };
      },
    });
    /* The next raidwide, by name only. Knowing which one comes next and whether it is soon is
       enough to plan a mitigation. The exact time is not asked. */
    const next = timeline.findIndex((_e, x) => x > i && isRaidwide(x));
    const hit = raidwideOf(i);
    if (hit !== undefined && raidwideLater(i)) {
      // Just after the boss's cast, the row's own raidwide is still to come. A second card asks
      // what comes after it, at its last hit.
      cards.push(raidwideCard(ID.raidwide + i, i + 0.5, i, ev.name, ev.time, i));
      const end = hit.hit?.times?.at(-1)?.time ?? hit.time;
      if (next > i) cards.push(raidwideCard(ID.afterHit + i, i + 0.75, i, `the ${hit.name}`, nearClock(end), next));
    } else if (next > i) cards.push(raidwideCard(ID.raidwide + i, i + 0.5, i, ev.name, ev.time, next));
  });
  return cards;
}
