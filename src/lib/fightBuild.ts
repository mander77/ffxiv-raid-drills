// The shared steps that turn a fight's own data into what the site uses: the hits of the full
// fight, the categories of each timeline line and each Cheat Sheet timeline row, and the pattern
// picks from saved settings or a link. Every fight calls these with its own ability list.

import { CATEGORIES } from "../data/categories";
import type {
  Ability,
  Category,
  ChoiceRow,
  Choices,
  Fight,
  FightBuild,
  FightData,
  FightSeg,
  FullFightData,
  Hit,
  Phase,
  Role,
  TimelineLine,
  TimelineRow,
} from "../types";
import { withoutClockRocks } from "./rocks";
import { sec } from "./time";

/** Two times closer than this are the same time: the sources write one decimal. */
const SAME = 0.05;

/** The categories of the abilities at t seconds, for a line of the fight timeline. */
export const categoriesAt = (abilities: readonly Ability[], t: number): Category[] => [
  ...new Set(abilities.filter((a) => Math.abs(a.time - t) < SAME).flatMap((a) => a.cats)),
];

/** The phase of the ability nearest to t seconds: a timeline card's phase. Timeline times are
    rounded to the second, so a row at the start of a phase can sit a fraction before the phase's
    exact first time; comparing it with the phase bounds would put it in the phase before. */
export function phaseNear(abilities: readonly (Ability & { phase: Phase })[], t: number): Phase {
  return abilities.reduce((best, a) => (Math.abs(a.time - t) < Math.abs(best.time - t) ? a : best)).phase;
}

/** The abilities that row i of the Cheat Sheet's timeline covers: from its time to the next
    row's time. The rows' times are rounded cast starts, so each bound is a second early. */
export function tlAbilities(abilities: readonly Ability[], timeline: readonly TimelineRow[], i: number): Ability[] {
  const t0 = sec(timeline[i].time) - 1;
  const t1 = i + 1 < timeline.length ? sec(timeline[i + 1].time) - 1 : Number.POSITIVE_INFINITY;
  return abilities.filter((a) => a.time >= t0 && a.time < t1);
}

/** Row i's categories, in the order of the colour key, so it shows the same marks as the ability
    list. */
export function timelineCategories(abilities: readonly Ability[], timeline: readonly TimelineRow[], i: number): Category[] {
  const found = new Set(tlAbilities(abilities, timeline, i).flatMap((a) => a.cats));
  return (Object.keys(CATEGORIES) as Category[]).filter((c) => found.has(c));
}

/** One way an ability makes hits: its hits when the rule fits it, else null. `next` is when the
    next ability starts. */
type HitFinder = (a: Ability, next: number, lines: readonly Pick<TimelineLine, "time" | "name">[]) => Hit[] | null;

/** How an ability makes hits, in order: the first that fits it gives its hits, so the order is
    part of the rule.
    - `hit.lines`: each timeline line named after it, up to the next ability, is a hit.
    - The enrage.
    - `hit.times`: its own list of hits.
    - Raid damage, at the ability's time.
    - Tank damage.
    - `hit.shared`: a shared hit (a stack or a shared tank buster).
    - A targeted attack, or one you dodge.
    An ability that fits none (a cast, a tether) has no hit. */
const HIT_FINDERS: readonly HitFinder[] = [
  (a, next, lines) => {
    const rule = a.hit;
    if (!rule?.lines) return null;
    const prefix = `${rule.lines} `;
    const isHit = (name: string): boolean => name.startsWith(prefix) && /^\d+$/.test(name.slice(prefix.length));
    return lines
      .filter((e) => e.time >= a.time && e.time < next && isHit(e.name))
      .map((e) => ({
        time: e.time,
        name: e.name,
        kind: rule.shared ? "shared" : a.cats.includes("raid") ? "raid" : "aoe",
        cat: a.cats[0] ?? "spot",
        ...(rule.area ? { area: rule.area } : {}),
      }));
  },
  (a) => (a.cats.includes("enrage") ? [{ time: a.time, name: a.name, kind: "enrage", cat: "enrage" }] : null),
  (a) => {
    if (!a.hit?.times) return null;
    const cat = a.cats[0] ?? "raid";
    return a.hit.times.map(({ time, name }) => ({ time, name, kind: cat === "raid" ? "raid" : "aoe", cat }));
  },
  (a) => (a.cats.includes("raid") ? [{ time: a.time, name: a.name, kind: "raid", cat: "raid" }] : null),
  (a) => (a.cats.includes("tank") ? [{ time: a.time, name: a.name, kind: "tank", cat: "tank" }] : null),
  (a) => (a.hit?.shared ? [{ time: a.time, name: a.name, kind: "shared", cat: a.cats[0] ?? "target" }] : null),
  (a) =>
    a.cats.includes("target") || a.cats.includes("dodge")
      ? [{ time: a.time, name: a.name, kind: "aoe", cat: a.cats.includes("target") ? "target" : "dodge" }]
      : null,
];

/** Every hit of the fight, in time order, from the ability list, its hit rule (Ability.hit, read by HIT_FINDERS) and the
    fight's timeline lines. */
export function buildHits(abilities: readonly Ability[], lines: readonly Pick<TimelineLine, "time" | "name">[]): Hit[] {
  const hits = abilities.flatMap((a, i) => {
    const next = abilities[i + 1]?.time ?? Number.POSITIVE_INFINITY;
    for (const find of HIT_FINDERS) {
      const found = find(a, next, lines);
      if (found) return found;
    }
    return [];
  });
  return hits.sort((a, b) => a.time - b.time);
}

/** What the engine reads from a fight to finish its build: its ability list, its arena (the
    boss's reach and a rock's radius), the boss's turn time and his facing at the pull. A fight passes its own FightData. */
// TS note: Pick<T, K> is T with only the keys K, so any FightData fits this type.
export type FightRules = Pick<FightData, "abilities" | "arena"> & { fullFight: Pick<FullFightData, "turnAfter" | "pullFacing"> };

/** The full fight as the engine uses it. It sorts the segments in time order and drops your own
    mark from their scenes: the fight draws you as the moving marker. It adds every hit, and
    each timeline line with the categories of its abilities. A line is a raidwide when it is a
    hit of raid damage (the "raid" category, as the Timeline marks it), or the enrage. */
export function finishFight(f: FightBuild, role: Role, rules: FightRules): Fight {
  const hits = buildHits(rules.abilities, f.lines);
  const raidHit = (e: TimelineLine): boolean =>
    hits.some((h) => h.kind === "raid" && h.name === e.name && Math.abs(h.time - e.time) < SAME);
  const lines = f.lines.map((e) => {
    const cats = categoriesAt(rules.abilities, e.time);
    return { ...e, cats, raidwide: cats.includes("enrage") || raidHit(e) };
  });
  const { hitbox, melee, rockR } = rules.arena;
  return {
    segs: clockSegs(f.segs, role).map((seg) => withoutClockRocks(seg, f.rocks ?? [])),
    crowd: f.crowd,
    lines,
    hits,
    end: f.end,
    platforms: f.platforms,
    rocks: f.rocks,
    summary: f.summary,
    code: f.code,
    choices: f.choices,
    role,
    reach: { hitbox, melee },
    rockR,
    turnAfter: rules.fullFight.turnAfter,
    pullFacing: rules.fullFight.pullFacing,
  };
}

/** A fight's segments as the clock needs them: in time order (activeSeg reads them so), and with
    your own mark left out of each scene. A Practice scene can mark where you stand (M11S's Arena
    Split towers mark where you ended the last round); on the clock you are the moving marker. */
export function clockSegs(segs: readonly FightSeg[], role: Role): FightSeg[] {
  // TS note: sort with a compare function, like List.Sort(Comparison) in C#. It keeps equal items in order.
  return [...segs]
    .sort((a, b) => a.from - b.from)
    .map((seg) => ({ ...seg, scene: { ...seg.scene, overlays: seg.scene.overlays.filter((o) => !(o.t === "mark" && o.label === role)) } }));
}

/** Choices from saved settings or a link: a value stays only when its row lists it, and anything
    else is the fight's "random" value. */
// TS note: `C extends Choices` lets a fight pass its own, narrower choices type and get it back.
export function cleanChoices<C extends Choices>(rows: readonly ChoiceRow[], random: C, x: unknown): C {
  const c: Record<string, string> = { ...random };
  if (x && typeof x === "object")
    for (const row of rows) {
      const found = row.options.find(([o]) => o === Reflect.get(x, row.key));
      if (found) c[row.key] = found[0];
    }
  // Every key is one of `random`'s, and every value one its row lists, so c has the shape of C.
  return c as C;
}
