// The shared steps that turn a fight's own data into what the site uses: the hits of the full
// fight, the categories of each timeline line and each Cheat Sheet timeline row, and the pattern
// picks from saved settings or a link. Every fight calls these with its own ability list.

import { CATEGORIES } from "../data/categories";
import type { ChoiceRow } from "../data/fights/types";
import type {
  Ability,
  Category,
  Choices,
  Fight,
  FightBuild,
  FightSeg,
  Hit,
  Overlay,
  Point,
  Reach,
  RockChange,
  SlotName,
  TimelineEvent,
  TLEvent,
} from "../types";
import { sec } from "./time";

/** Two times closer than this are the same time: the sources write one decimal. */
const SAME = 0.05;

/** The categories of the abilities at t seconds, for a line of the fight timeline. */
export const categoriesAt = (abilities: readonly Ability[], t: number): Category[] => [
  ...new Set(abilities.filter((a) => Math.abs(a.t - t) < SAME).flatMap((a) => a.cats)),
];

/** The abilities that row i of the Cheat Sheet's timeline covers: from its time to the next
    row's time. The rows' times are rounded cast starts, so each bound is a second early. */
export function tlAbilities(abilities: readonly Ability[], timeline: readonly TimelineEvent[], i: number): Ability[] {
  const t0 = sec(timeline[i].t) - 1;
  const t1 = i + 1 < timeline.length ? sec(timeline[i + 1].t) - 1 : Number.POSITIVE_INFINITY;
  return abilities.filter((a) => a.t >= t0 && a.t < t1);
}

/** Row i's categories, in the order of the colour key, so it shows the same marks as the ability
    list. */
export function timelineCategories(abilities: readonly Ability[], timeline: readonly TimelineEvent[], i: number): Category[] {
  const found = new Set(tlAbilities(abilities, timeline, i).flatMap((a) => a.cats));
  return (Object.keys(CATEGORIES) as Category[]).filter((c) => found.has(c));
}

/** Every hit of the fight, in time order, from the ability list, its hit rules and the fight's
    timeline lines. */
export function buildHits(abilities: readonly Ability[], events: readonly { t: number; name: string }[]): Hit[] {
  const hits: Hit[] = [];
  abilities.forEach((a, i) => {
    const rule = a.hit ?? {};
    const next = abilities[i + 1]?.t ?? Number.POSITIVE_INFINITY;
    if (rule.lines) {
      const prefix = `${rule.lines} `;
      const isHit = (name: string): boolean => name.startsWith(prefix) && /^\d+$/.test(name.slice(prefix.length));
      for (const e of events)
        if (e.t >= a.t && e.t < next && isHit(e.name))
          hits.push({
            t: e.t,
            name: e.name,
            kind: rule.shared ? "shared" : a.cats.includes("raid") ? "raid" : "aoe",
            cat: a.cats[0] ?? "spot",
            ...(rule.area ? { area: rule.area } : {}),
          });
    } else if (a.cats.includes("enrage")) hits.push({ t: a.t, name: a.name, kind: "enrage", cat: "enrage" });
    else if (rule.times) {
      const cat = a.cats[0] ?? "raid";
      for (const { t, name } of rule.times) hits.push({ t, name, kind: cat === "raid" ? "raid" : "aoe", cat });
    } else if (a.cats.includes("raid")) hits.push({ t: a.t, name: a.name, kind: "raid", cat: "raid" });
    else if (a.cats.includes("tank")) hits.push({ t: a.t, name: a.name, kind: "tank", cat: "tank" });
    else if (rule.shared) hits.push({ t: a.t, name: a.name, kind: "shared", cat: a.cats[0] ?? "target" });
    else if (a.cats.includes("target") || a.cats.includes("dodge"))
      hits.push({ t: a.t, name: a.name, kind: "aoe", cat: a.cats.includes("target") ? "target" : "dodge" });
  });
  return hits.sort((a, b) => a.t - b.t);
}

/** What the engine needs from a fight to finish its build. */
export interface FightRules {
  abilities: readonly Ability[];
  /** The boss's reach, for the rest formation. */
  reach: Reach;
  /** A rock's radius (Fight.rock). */
  rock: number;
  /** How long after a hit the boss turns to face his next spot (Fight.turnAfter). */
  turnAfter: number;
}

/** A scene's segment for the clock: the pieces of a rock that changes on the clock (Fight.rocks),
    and what goes off with it, leave its overlays, cues and reveals, since the clock draws them at
    their own time. A step's hits keep them: its spot must still miss them. */
export function withoutClockRocks(seg: FightSeg, rocks: readonly RockChange[]): FightSeg {
  if (!rocks.length) return seg;
  // A piece is the same whatever step it shows until (`until`).
  const same = ({ until: _, ...o }: Overlay): string => JSON.stringify(o);
  const off = rocks.flatMap((c) => c.overlays ?? []).map(same);
  const keep = (o: Overlay): boolean =>
    !(o.t === "rock" && o.state && rocks.some((c) => c.rock[0] === o.x && c.rock[1] === o.y)) && !off.includes(same(o));
  const sc = seg.scene;
  return {
    ...seg,
    scene: {
      ...sc,
      overlays: sc.overlays.filter(keep),
      steps: sc.steps.map((st) => ({
        ...st,
        ...(st.cue && { cue: st.cue.filter(keep) }),
        ...(st.reveal && { reveal: st.reveal.filter(keep) }),
        ...(st.revealAt && { revealAt: (p: Point) => (st.revealAt?.(p) ?? []).filter(keep) }),
      })),
    },
  };
}

/** The full fight as the engine uses it: every hit, and each timeline line with the categories of
    its abilities. A line is a raidwide when it is a hit of raid damage (the "raid" category, as
    the Timeline marks it), or the enrage. */
export function finishFight(f: FightBuild, s: SlotName, rules: FightRules): Fight {
  const hits = buildHits(rules.abilities, f.events);
  const raidHit = (e: TLEvent): boolean => hits.some((h) => h.kind === "raid" && h.name === e.name && Math.abs(h.t - e.t) < SAME);
  const events = f.events.map((e) => {
    const cats = categoriesAt(rules.abilities, e.t);
    return { ...e, cats, raidwide: cats.includes("enrage") || raidHit(e) };
  });
  return {
    segs: f.segs.map((seg) => withoutClockRocks(seg, f.rocks ?? [])),
    crowd: f.crowd,
    events,
    hits,
    end: f.end,
    platforms: f.platforms,
    rocks: f.rocks,
    summary: f.summary,
    code: f.code,
    choices: f.choices,
    slot: s,
    reach: rules.reach,
    rock: rules.rock,
    turnAfter: rules.turnAfter,
  };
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
