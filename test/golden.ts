// The golden table: every drill of a fight as text a person can read, for
// test/data/fights/golden.test.ts. One file per drill holds its patterns, each named by its rolls
// (what the random parts came out as), and for each pattern what every role's steps ask and show.

import { inZone, zoneCenter } from "../src/lib/geometry";
import { buildPattern, type Pattern } from "../src/lib/practice";
import { stepZone } from "../src/lib/scoring";
import type { Drill, FightData, Overlay, PartySpots, Point, Role, Scene, Step, StepResult, Zone, ZoneShape } from "../src/types";
import { codeAt, codesOf, variantOf } from "./codes";
import { rolesOf } from "./roles";

/* ---------- values as text ---------- */

/** A number to 0.1 units. */
const num = (v: number): string => {
  const s = v.toFixed(1);
  return s === "-0.0" ? "0.0" : s;
};
const point = (p: Point): string => `(${num(p[0])}, ${num(p[1])})`;
const isPointValue = (v: unknown): v is Point => Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === "number");

/** A short hash of a text (FNV-1a), as 6 hex characters: it changes when anything in the text does. */
function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, "0").slice(0, 6);
}

/** How many points of a list are written out in full. A longer list (an area drawn one ray at a
    time has 361) is written as its size instead. */
const POINTS_IN_FULL = 8;

/** A list of points: each point when they are few, else how many, the area and box they span and
    a hash of them all, so any moved point still changes the line. */
function points(pts: readonly Point[]): string {
  if (pts.length <= POINTS_IN_FULL) return pts.map(point).join(" ");
  const xs = pts.map((p) => p[0]),
    ys = pts.map((p) => p[1]);
  // The shoelace formula: the area inside the points, taken as a polygon.
  const area = Math.abs(pts.reduce((sum, p, i) => sum + p[0] * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * p[1], 0)) / 2;
  const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(num).join(", ");
  return `${pts.length} points, area ${num(area)}, box [${box}], #${hash(pts.map(point).join(""))}`;
}

/** Any plain value as text: numbers to 0.1, points as (x, y), objects as their fields. */
function value(v: unknown): string {
  if (typeof v === "number") return num(v);
  if (typeof v === "boolean") return v ? "yes" : "no";
  if (typeof v === "function") return "(a function)";
  if (v == null) return "none";
  if (isPointValue(v)) return point(v);
  if (Array.isArray(v)) return v.every(isPointValue) ? points(v) : `[${v.map(value).join(", ")}]`;
  if (typeof v === "object") return fields(v as Record<string, unknown>);
  return String(v);
}

/** An object's fields as text. x and y read as one point, "at (x, y)"; x2 and y2 as "to (x, y)". */
function fields(o: Record<string, unknown>, skip: readonly string[] = []): string {
  const parts: string[] = [];
  if (typeof o.x === "number" && typeof o.y === "number") parts.push(`at ${point([o.x, o.y])}`);
  if (typeof o.x2 === "number" && typeof o.y2 === "number") parts.push(`to ${point([o.x2, o.y2])}`);
  for (const [k, v] of Object.entries(o)) {
    if (["x", "y", "x2", "y2", ...skip].includes(k) || v === undefined) continue;
    parts.push(`${k} ${value(v)}`);
  }
  return parts.length ? parts.join(", ") : "nothing";
}

/** One piece on the arena: its type, then its fields. */
const piece = (o: Overlay, skip: readonly string[] = []): string => `${o.t} ${fields(o as Record<string, unknown>, ["t", ...skip])}`.trim();

/* ---------- zones ---------- */

/** The grid a rule zone is sampled on: every GRID_STEP units, from GRID_FROM to GRID_TO each way.
    It reaches past the 100 x 100 arena, for a fight whose arena splits wider. */
const GRID_FROM = -20,
  GRID_TO = 120,
  GRID_STEP = 2;

/** A rule zone's rule, sampled: how many grid points it accepts, and a hash of which ones. The
    count says how much of the area changed; the hash changes when any grid point does. */
function sampled(z: Zone): string {
  let bits = "",
    inside = 0,
    total = 0;
  for (let y = GRID_FROM; y <= GRID_TO; y += GRID_STEP)
    for (let x = GRID_FROM; x <= GRID_TO; x += GRID_STEP) {
      const hit = inZone([x, y], z);
      bits += hit ? "1" : "0";
      inside += hit ? 1 : 0;
      total++;
    }
  return `${inside} of ${total} grid points, #${hash(bits)}`;
}

/** One drawn shape of a zone. */
function shape(z: ZoneShape): string {
  const look = "look" in z && z.look ? `, look ${z.look}` : "";
  if ("fn" in z) return `(${z.show.map(shape).join("; ")})`;
  if ("c" in z) return `circle at ${point(z.c)} r ${num(z.r)}${look}`;
  if ("rect" in z) return `rect [${z.rect.map(num).join(", ")}]${look}`;
  return `poly ${points(z.poly)}${z.hole ? `, hole ${points(z.hole)}` : ""}${look}`;
}

/** A step's correct zone, as lines: a circle or a rectangle on one line; a rule zone as its drawn
    shapes, its holes and its sampled rule. */
function zoneLines(z: Zone): string[] {
  if (!("fn" in z)) return [shape(z)];
  return [
    `area, label ${point(z.label)}`,
    ...z.show.map((s) => `  drawn: ${shape(s)}`),
    ...(z.holes ?? []).map((h) => `  hole: ${shape(h)}`),
    `  rule: ${sampled(z)}`,
  ];
}

/* ---------- a scene, field by field ---------- */

/** One field of one role's scene: where it belongs ("Scene", "Step 1"), its name and its value
    as lines. The fields of a section with the same `fold` (each other player's spot) share one line
    when the roles agree. */
interface Entry {
  section: string;
  field: string;
  lines: string[];
  fold?: string;
}

/** Each other player's spot as an entry of its own, so the roles' views of one player compare. */
const partyEntries = (section: string, name: string, spots: PartySpots | undefined): Entry[] =>
  Object.entries(spots ?? {}).map(([role, spot]) => ({
    section,
    field: `${name} ${role}`,
    lines: [spot === "you" ? "with you" : point(spot)],
    fold: name,
  }));

/** A named list of pieces, one per line, or nothing when the list is empty or missing. */
const pieces = (section: string, field: string, list: readonly Overlay[] | undefined): Entry[] =>
  list?.length ? [{ section, field, lines: list.map((o) => piece(o)) }] : [];

/** The fields of a step that golden() writes in its own way. Any other field is written as it is,
    so a field added to Step later is in the table with no change here. */
const STEP_OWN = ["question", "answer", "zone", "zoneFrom", "stand", "reveal", "revealOnSpot", "hits", "party", "cue", "leave"];

/** One step's entries: its text, its zone, its correct spot, what it shows and hits, and where the
    others go. The spot is the one the safety tests answer with: `stand`, or the zone's middle. */
function stepEntries(step: Step, i: number, zone: Zone, spot: Point): Entry[] {
  const section = `Step ${i + 1}`;
  const one = (field: string, ...lines: string[]): Entry => ({ section, field, lines });
  const rest = Object.entries(step).filter(([k, v]) => !STEP_OWN.includes(k) && v !== undefined);
  return [
    one("question", step.question),
    one("answer", ...step.answer),
    one("zone", ...zoneLines(zone), ...(step.zoneFrom ? ["  made from the answers before"] : [])),
    one("spot", `${point(spot)}${step.stand ? ", its stand" : ""}`),
    ...pieces(section, "cue", step.cue),
    ...pieces(section, "reveal", [...(step.reveal ?? []), ...(step.revealOnSpot?.(spot) ?? [])]),
    ...pieces(section, "hits", step.hits),
    ...(step.leave ? [one("leave", piece(step.leave))] : []),
    ...partyEntries(section, "party", step.party),
    ...rest.map(([k, v]) => one(k, value(v))),
  ];
}

/** The fields of a scene that golden() writes in its own way; the others are written as they are. */
const SCENE_OWN = ["setup", "rule", "steps", "overlays", "boss", "bossByStep", "party"];

/** One role's scene as entries: its text, what is on the arena, then each step answered with its
    correct spot, in order (a later step's zone can depend on the earlier answers). */
function sceneEntries(scene: Scene): Entry[] {
  const section = "Scene";
  const one = (field: string, ...lines: string[]): Entry => ({ section, field, lines });
  const rest = Object.entries(scene).filter(([k, v]) => !SCENE_OWN.includes(k) && v !== undefined);
  const results: StepResult[] = [];
  const steps = scene.steps.flatMap((step, i) => {
    const zone = stepZone(step, results);
    if (!zone) throw new Error(`step ${i + 1} has no zone`);
    const spot = step.stand ?? zoneCenter(zone);
    results.push({ spot, correct: true, zone, drop: step.drop ? spot : null });
    return stepEntries(step, i, zone, spot);
  });
  const boss = scene.bossByStep
    ? scene.steps.map((_, i) => one(`boss after ${i} answers`, value(scene.bossByStep?.(i))))
    : scene.boss
      ? [one("boss", value(scene.boss))]
      : [];
  return [
    one("setup", ...scene.setup),
    one("rule", ...scene.rule),
    ...boss,
    ...pieces(section, "on the arena", scene.overlays),
    ...partyEntries(section, "party start", scene.party?.start),
    ...rest.map(([k, v]) => one(k, value(v))),
    ...steps,
  ];
}

/** A field's value as lines: a one-line value beside its name, a longer one under it. */
const fieldLines = (name: string, lines: readonly string[]): string[] =>
  lines.length === 1 ? [`${name}: ${lines[0]}`] : [`${name}:`, ...lines.map((l) => `  ${l}`)];

/** One field of a section across the roles: each role's value, as one text. */
interface Field {
  fold?: string;
  byRole: Map<Role, string>;
}

/** Every role's scene of one pattern as one text, section by section and field by field. A value
    that every role with the field shares is written once. A value only some share names them:
    "zone [MT, OT]". So a changed line names the step, the field and the roles. */
function mergedText(scenes: ReadonlyMap<Role, Scene>): string {
  // Each section's fields, in the order the roles' scenes first give them.
  const sections = new Map<string, Map<string, Field>>();
  for (const [role, scene] of scenes)
    for (const e of sceneEntries(scene)) {
      const fieldsOf = sections.get(e.section) ?? new Map<string, Field>();
      sections.set(e.section, fieldsOf);
      const field = fieldsOf.get(e.field) ?? { fold: e.fold, byRole: new Map<Role, string>() };
      fieldsOf.set(e.field, field);
      field.byRole.set(role, e.lines.join("\n"));
    }
  const out: string[] = [];
  for (const [section, fieldsOf] of sections) {
    out.push("", `### ${section}`, "");
    // The folded lists of this section: where each one's line goes, and its parts so far.
    const folded = new Map<string, { index: number; parts: string[] }>();
    for (const [name, { fold, byRole }] of fieldsOf) {
      const groups = new Map<string, Role[]>();
      for (const [role, text] of byRole) groups.set(text, [...(groups.get(text) ?? []), role]);
      if (groups.size === 1 && fold) {
        // A player's spot that every role agrees on joins its list's one line.
        const list = folded.get(fold) ?? { index: out.push("") - 1, parts: [] };
        folded.set(fold, list);
        list.parts.push(`${name.slice(fold.length + 1)} ${[...groups.keys()][0]}`);
        continue;
      }
      for (const [text, roles] of groups)
        out.push(...fieldLines(groups.size === 1 ? name : `${name} [${roles.join(", ")}]`, text.split("\n")));
    }
    for (const [fold, list] of folded) out[list.index] = `${fold}: ${list.parts.join(", ")}`;
  }
  return out.slice(1).join("\n");
}

/* ---------- a pattern ---------- */

/** Where the other players stand, on one line. */
const party = (spots: PartySpots): string =>
  Object.entries(spots)
    .map(([role, spot]) => `${role} ${spot === "you" ? "with you" : point(spot)}`)
    .join(", ");

/** The pieces that are text or a player, not something the pattern places. */
const NOT_ROLLED = ["mark", "tag", "order", "guide"];

/** One role's view of a pattern's rolls, as lines: what the random parts came out as. They are
    read from the role's scene, not from the code: the variant, the arena's turn, where the boss
    stands, each piece the pattern places (on the arena from the start, or as a step's cue), where
    the party starts, and every other field of the scene (who carries a head marker, whose tether
    comes from where, a fight's own plan). */
function rollLines(drill: Drill, role: Role, code: string, { scene, quarterTurns }: Pattern = buildPattern(drill, role, code)): string[] {
  const variant = variantOf(drill, code);
  const placed = [...scene.overlays, ...scene.steps.flatMap((s) => s.cue ?? [])].filter((o) => !NOT_ROLLED.includes(o.t));
  const rest = Object.entries(scene).filter(([k, v]) => !SCENE_OWN.includes(k) && v !== undefined);
  return [
    ...(variant ? [`variant ${variant}`] : []),
    ...(drill.rotate ? [`turned ${quarterTurns} quarter turns`] : []),
    ...(scene.boss ? [`boss ${value(scene.boss)}`] : []),
    ...placed.map((o) => piece(o, ["spawn", "until"])),
    ...(scene.party?.start ? [`party start: ${party(scene.party.start)}`] : []),
    ...rest.map(([k, v]) => `${k}: ${value(v)}`),
  ];
}

/** One pattern of the table: its rolls, the name the table knows it by, and its whole text. */
interface Rolled {
  rolls: string;
  text: string;
}

const ROLLS = "Rolls:";

/** A pattern's rolls from a code: every role's view of them, each line once (a role's scene
    shows only the random parts that role meets), and the scenes they were read from. */
function rolledBy(fight: FightData, drill: Drill, code: string): { rolls: string; scenes: Map<Role, Scene> } {
  const built = new Map(rolesOf(fight, drill.id).map((role) => [role, buildPattern(drill, role, code)]));
  const lines = new Set([...built].flatMap(([role, pattern]) => rollLines(drill, role, code, pattern)));
  const rolls = [ROLLS, ...(lines.size ? [...lines] : ["nothing random"]).map((l) => `  ${l}`)].join("\n");
  return { rolls, scenes: new Map([...built].map(([role, pattern]) => [role, pattern.scene])) };
}

/** One pattern, built from a code for every role that plays the drill: its rolls, and its text,
    which is the rolls, then every role's scene (mergedText). */
function patternOf(fight: FightData, drill: Drill, code: string): Rolled {
  const { rolls, scenes } = rolledBy(fight, drill, code);
  return { rolls, text: `${rolls}\n\n${mergedText(scenes)}` };
}

/* ---------- a drill's file ---------- */

const HEADING = /^## Pattern \d+\n\n/m;

/** The patterns a drill's golden file holds, in order. */
function patternsIn(file: string): Rolled[] {
  return file
    .replaceAll("\r\n", "\n")
    .split(HEADING)
    .slice(1)
    .map((part) => ({ rolls: part.split("\n\n")[0], text: part.trimEnd() }));
}

/** How many codes a file's patterns are looked for in. Only a change to which code builds which
    pattern searches this far: until then the fight's fixed codes build every pattern of the file.
    It finds every pattern of a drill with up to a few thousand patterns. A drill whose random
    parts multiply to far more (M11S's Arena Split and Ecliptic Stampede) does not find its own
    again in five times as many codes, so the search stops here. */
const CODES_SEARCHED = 20_000;

/** The codes a drill's patterns are looked for in, in order: the fight's fixed codes first. */
// TS note: function* is a generator, like a C# method with yield return: the caller takes one
// code at a time, and the codes it never asks for are never made.
function* codesSearched(fight: FightData): Generator<string> {
  const fixed = codesOf(fight);
  yield* fixed;
  for (let i = 0; i < CODES_SEARCHED; i++) if (!fixed.includes(codeAt(i))) yield codeAt(i);
}

/** The first line where two texts differ, from each. */
function firstDifference(a: string, b: string): string {
  const la = a.split("\n"),
    lb = b.split("\n");
  const i = la.findIndex((line, n) => line !== lb[n]);
  return `line ${i + 1}:\n  ${la[i]}\n  ${lb[i]}`;
}

/** A new drill's patterns: one for each different pattern the fight's fixed codes build. It fails
    when two codes with the same rolls build different patterns: then rollLines misses a random
    part, and the table could not tell the two apart. */
function newPatterns(fight: FightData, drill: Drill): string[] {
  const byRolls = new Map<string, { code: string; text: string }>();
  for (const code of codesOf(fight)) {
    const { rolls, text } = patternOf(fight, drill, code);
    const known = byRolls.get(rolls);
    if (!known) byRolls.set(rolls, { code, text });
    else if (known.text !== text)
      throw new Error(
        `${drill.id}: codes ${known.code} and ${code} have the same rolls but build different patterns:\n${rolls}\n${firstDifference(known.text, text)}`,
      );
  }
  return [...byRolls.values()].map((p) => p.text);
}

/** The patterns a golden file names, built again today. Each pattern is found by its rolls, in
    whichever code builds them now, so a change to which code builds which pattern changes
    nothing here.

    The fight's fixed codes are tried first. When they build none of the file's rolls, the
    patterns themselves changed (a moved spot is part of the rolls), so no other code is tried.
    When they build some, the others are looked for in many more codes.

    A pattern whose rolls no code builds is replaced by the next pattern of the fixed codes that
    the file does not have. So after a change to the patterns themselves, the file's patterns line
    up one for one with the new ones, and the diff shows what moved. */
function samePatterns(fight: FightData, drill: Drill, known: readonly Rolled[]): string[] {
  const first = rolesOf(fight, drill.id)[0];
  const fixed = codesOf(fight);
  const found = new Map<string, string>();
  // Each wanted pattern's rolls, as a set of lines: the first role's view must be part of one of
  // them, which one build can tell, before every other role's scene is built too.
  const wanted = new Map(known.map((p) => [p.rolls, new Set(p.rolls.split("\n").map((l) => l.slice(2)))]));
  /** The fixed codes that built none of the file's patterns, and the rolls each one built. */
  const spare: Rolled[] = [];
  let tried = 0;
  for (const code of codesSearched(fight)) {
    if (found.size === wanted.size || (tried++ === fixed.length && found.size === 0)) break;
    const isFixed = tried <= fixed.length;
    const mine = rollLines(drill, first, code);
    const fits = [...wanted].some(([rolls, lines]) => !found.has(rolls) && mine.every((l) => lines.has(l)));
    if (!fits && !isFixed) continue;
    const { rolls, scenes } = rolledBy(fight, drill, code);
    const text = (): string => `${rolls}\n\n${mergedText(scenes)}`;
    if (wanted.has(rolls) && !found.has(rolls)) found.set(rolls, text());
    else if (isFixed && !wanted.has(rolls) && !spare.some((p) => p.rolls === rolls)) spare.push({ rolls, text: text() });
  }
  return known.map((p) => found.get(p.rolls) ?? spare.shift()?.text ?? `${p.rolls}\n\nNone of the codes searched builds these rolls.`);
}

/** A drill's golden file, as it should read today. `file` is the file as it is now, or null when
    there is none yet: then the fight's fixed codes choose the patterns. To choose them again,
    delete the file and run the test with -u. */
export function golden(fight: FightData, drill: Drill, file: string | null): string {
  const known = file === null ? [] : patternsIn(file);
  const patterns = known.length ? samePatterns(fight, drill, known) : newPatterns(fight, drill);
  const head = [
    `# ${drill.id}: ${drill.title}`,
    "",
    "What this mechanic builds today, written by test/data/fights/golden.test.ts. Never edit it by hand.",
    "Each pattern is named by its rolls. A step's spot is the one the safety tests answer with.",
    "Numbers are arena units to 0.1. A changed line here is a changed zone, spot, piece or text.",
  ];
  return `${[...head, ...patterns.map((text, i) => `\n## Pattern ${i + 1}\n\n${text}`)].join("\n")}\n`;
}
