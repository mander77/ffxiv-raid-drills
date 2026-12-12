// What the live arena draws: the scene's pieces, your answers, the party, the tethers and the
// frame, as data. LiveArena draws it; Practice and the fight clock both use it.
import type { ArenaSizes, Boss, MarkOverlay, Overlay, Point, Role, Scene, Step, StepResult, TakeTether, Zone } from "../types";
import { clearOf } from "./areas";
import { tagBox, YOU_HALF } from "./drawSizes";
import { coversFacing, facingAsked } from "./facing";
import { dist, rot, rotOverlay, rotTakeTether, takeTetherEnd, thrownTo, unit, zoneCenter, zoneCorners } from "./geometry";
import { type PieceLayer, pastEndsOf, pieceLayers } from "./layers";
import { partyNow, STACK_APART, youStart } from "./partyRoute";
import { bossFor } from "./practice";
import { latestRocks } from "./rocks";
import { askedZone } from "./scoring";
import { type SplitView, splitViewOf } from "./splitFraming";

/** How far in from a spawn group's piece, toward the arena center, its order number goes, so it
    stays clear of the piece's name on the outer side. The app's choice. */
const ORD_IN = 10;

/** How far north of you a stack marker that follows the party stands, when another player has
    it. The app's choice: close, but clear of your own mark. */
const HEAD_BESIDE = 5;

/** What the fight clock decides for the arena. Practice gives none of it: there the answers
    decide. */
export interface ClockFacts {
  /** The boss, where the clock places him. */
  boss: Boss | null;
  /** How many spawn groups have spawned (the weapons, in M11S). Each one shows as it spawns. */
  spawned?: number;
  /** Whether the puddle of step i has gone off, so it fades. */
  wentOff?: (i: number) => boolean;
}

export interface ArenaPiecesInput {
  scene: Scene;
  quarterTurns: number;
  results: readonly StepResult[];
  /** The last answer shows on the floor. */
  showLast: boolean;
  /** Show me: the correct area of the step asked. */
  hint: boolean;
  sizes: ArenaSizes;
  /** The fight clock. Left out, the arena is Practice's: it draws the party, the tethers and
      your start itself, from your answers. On the clock, the fight screen moves those. */
  clock?: ClockFacts;
}

/** One spawn group of a scene whose pieces spawn (Scene.spawning): the pieces with the same
    `spawn` number, such as one of the boss's weapons with its name tag. */
export interface SpawnGroup {
  /** Turned by the pattern. The group the boss stands on loses its name tag: his ring says
      which one it is. */
  pieces: Overlay[];
  /** It has resolved, so it fades. */
  gone: boolean;
  /** It has not spawned yet, so it is hidden. */
  unspawned: boolean;
  /** Its order number's spot, in a scene that plays its spawns. */
  order?: Point;
  /** Practice plays the spawns one second apart: this one's wait, in seconds. */
  delay?: number;
}

/** A puddle you dropped (`fading` once it has gone off), or a piece a step leaves behind, with
    the step it belongs to. */
// TS note: a union of two object types; `"leave" in d` tells which one d is.
export type Drop = { stepIndex: number; at: Point; r: number; fading: boolean } | { stepIndex: number; leave: Overlay };

/** The step a zone belongs to, with the zone, for the areas and labels the arena shows. */
export interface StepZone {
  zone: Zone;
  step: Step;
}

export interface ArenaPieces {
  /** Every step is answered. */
  done: boolean;
  /** The step whose question shows: after an incorrect answer, the one answered. */
  asked: number;
  boss: Boss | null;
  spawns: SpawnGroup[];
  /** The scene's pieces, its rocks as they are now, by layer. */
  base: Record<PieceLayer, Overlay[]>;
  /** What the last answer revealed, by layer. */
  reveal: Record<PieceLayer, Overlay[]>;
  /** The cues shown so far, by layer. */
  cues: Record<PieceLayer, Overlay[]>;
  /** The last answer, with its step. */
  last?: { result: StepResult; step: Step };
  /** In step order. */
  drops: Drop[];
  /** Your tether, from its portal to where you stand (Practice). */
  yourTether?: { portal: Point; to: Point; fixed?: boolean };
  /** Your mark at your tether's end before your first click. */
  tetherMark?: MarkOverlay;
  /** The other players and where they stand (Practice). */
  others: [Role, Point][];
  /** The other players' tethers (Practice). */
  otherTethers: { who: Role; portal: Point; at: Point }[];
  /** The tethers players take, each to its player or its rock (Practice). */
  taken: { line: TakeTether; to: Point }[];
  /** The head marker the arena draws on its mark, and the marker. */
  head?: { mark: MarkOverlay; marker: NonNullable<Scene["headMark"]> };
  /** The other players with a head marker while its step is asked (Practice). */
  marked: [Role, Point][];
  /** Your mark before your first click (Practice), when the scene does not draw it. */
  myStart: Point | null;
  /** The players whose marks fade (Practice): while a step asks about the boss's facing, they
      stand over the arrow on his ring. Your own start counts with its glow. */
  faded: ReadonlySet<Role>;
  /** The name tags on the arena, which a zone's label keeps clear of. */
  tags: ReturnType<typeof tagBox>[];
  /** Show me's zone. */
  hint?: StepZone;
  /** The arena is split in two platforms now. */
  split: boolean;
  /** The platform that is gone. */
  gone?: "west" | "east";
  /** How far past the walls the portals reach. */
  pastEnds: number;
  /** What the split arena frames, from your answers: where you stand, the last answer and Show me. */
  splitView: SplitView;
}

type Mark = MarkOverlay;
type HeadMark = NonNullable<ArenaPieces["head"]>;

/** What the live arena draws for a scene and your answers, in Practice or on the fight clock. */
export function arenaPieces({ scene: sc, quarterTurns, results, showLast, hint, sizes, clock }: ArenaPiecesInput): ArenaPieces {
  const n = results.length;
  const done = n >= sc.steps.length;
  const asking = showLast ? n - 1 : n;
  // After a correct answer the next question is already asked; after an incorrect one it waits
  // for Next step.
  const asked = showLast && !results[n - 1]?.correct ? n - 1 : n;
  const boss = clock ? clock.boss : bossFor(sc, quarterTurns, n, showLast);
  const lastResult = showLast ? results[n - 1] : undefined;
  const last = lastResult ? { result: lastResult, step: sc.steps[n - 1] } : undefined;
  const { scenePieces, revealed, cuePieces } = piecesShown(sc, quarterTurns, results, showLast, asked);
  const allPieces = [...scenePieces, ...revealed, ...cuePieces];
  const mine = lastClick(results);
  const lastSpot = mine >= 0 ? results[mine].spot : undefined;

  // On the fight clock the fight screen draws the party, the tethers and your start: they move
  // with the clock. Practice draws them here, from your answers.
  let others = clock ? new Map<Role, Point>() : partyNow(sc, quarterTurns, results, sizes, sizes.rockR ?? 0);
  let tethers = clock
    ? { otherTethers: [], taken: [] }
    : tetherPieces({ scene: sc, quarterTurns, results, showLast, asked, sizes, others });
  let head = headMarkPieces(sc, quarterTurns, n, lastSpot, others, clock !== undefined);
  // Your own mark before your first click (Practice), where you stand then, like the others: the
  // mechanic's start or your rest spot, unless the scene draws your mark itself.
  const drawn = drawnMark(sc, quarterTurns, tethers.tetherMark, head.head);
  const myStart = !clock && n === 0 && !drawn ? youStart(sc, quarterTurns, sizes) : null;
  // Before your first click no other player starts on your mark. Your mark stays where the scene
  // puts it (it can be your tether's end, a clue), and they make room; their tethers follow them.
  const yours = drawn ?? myStart;
  if (!clock && n === 0 && yours) {
    // A player who takes a tether keeps their start: whether they stand on its line is a clue.
    const takers = sc.tethers?.take?.lines.map((l) => l.by) ?? [];
    const moved = offYou(others, yours, takers);
    if (moved !== others) {
      others = moved;
      tethers = tetherPieces({ scene: sc, quarterTurns, results, showLast, asked, sizes, others });
      head = headMarkPieces(sc, quarterTurns, n, lastSpot, others, false);
    }
  }
  const facing = facingAsked(sc.steps[asked], boss);
  const faded = new Set<Role>();
  if (facing) {
    for (const [who, at] of others) if (coversFacing(at, facing, sizes.hitbox)) faded.add(who);
    if (myStart && sc.party && coversFacing(myStart, facing, sizes.hitbox, YOU_HALF)) faded.add(sc.party.role);
  }

  // Show me: the correct area of the step asked.
  const hintStep = hint ? sc.steps[n] : undefined;
  const hintZone = hintStep ? askedZone(hintStep, results, quarterTurns) : undefined;

  // During the split the arena frames your platform: where you stand now, the last answer (your
  // click, and the correct area when it was not) and the area Show me gives all stay in view.
  const here = standingAt(sc, quarterTurns, results, drawn ?? myStart);
  const keep: Point[] = [
    ...(here ? [here] : []),
    ...(lastResult && !lastResult.missed ? [lastResult.spot] : []),
    ...(lastResult && !lastResult.correct ? zoneCorners(lastResult.zone) : []),
    ...(hintZone ? zoneCorners(hintZone) : []),
  ];
  const plat = sc.platforms;

  return {
    done,
    asked,
    boss,
    spawns: spawnGroups(sc, quarterTurns, n, asking, boss, clock?.spawned),
    base: pieceLayers(scenePieces),
    reveal: pieceLayers(revealed.filter((o) => o.t !== "rock")),
    cues: pieceLayers(cuePieces.filter((o) => o.t !== "rock")),
    ...(last ? { last } : {}),
    drops: dropsOf(sc, results, asking, asked, clock?.wentOff),
    ...tethers,
    others: [...others],
    ...head,
    myStart,
    faded,
    tags: allPieces.flatMap((o) => (o.t === "tag" ? [tagBox(o)] : [])),
    ...(hintZone && hintStep ? { hint: { zone: hintZone, step: hintStep } } : {}),
    split: plat !== undefined && (plat.splitAfter === undefined || n > plat.splitAfter),
    ...(plat?.gone && n > plat.gone.afterStep ? { gone: plat.gone.side } : {}),
    pastEnds: pastEndsOf(allPieces),
    splitView: splitViewOf(keep, sizes.split),
  };
}

/** The spawn groups of a scene, `n` steps answered. The pieces with a spawn number each get their
    own group. Groups that resolved fade; the one just answered stays until the next step. On the
    fight clock each group shows as it spawns (`spawned` of them so far); with `spawning.ahead`,
    each answered step brings in one more. */
function spawnGroups(
  sc: Scene,
  quarterTurns: number,
  n: number,
  asking: number,
  boss: Boss | null,
  spawned: number | undefined,
): SpawnGroup[] {
  const groups: Overlay[][] = [];
  for (const o of sc.overlays) {
    if (o.spawn == null) continue;
    groups[o.spawn] ??= [];
    groups[o.spawn].push(o);
  }
  const visible = spawned ?? (sc.spawning?.ahead != null ? sc.spawning.ahead + n : Number.POSITIVE_INFINITY);
  return groups.map((g, i): SpawnGroup => {
    // A group stands where its first piece with a place stands. A name tag only labels a piece.
    const pos = g.find((o) => "x" in o && o.t !== "tag");
    const at = pos && "x" in pos ? rotOverlay(pos, quarterTurns) : undefined;
    const onBoss = boss && at && "x" in at && Math.hypot(at.x - boss.x, at.y - boss.y) < 0.5;
    const toCenter = pos && "x" in pos ? unit([50 - pos.x, 50 - pos.y]) : undefined;
    return {
      pieces: (onBoss ? g.filter((o) => o.t !== "tag") : g).map((o) => rotOverlay(o, quarterTurns)),
      gone: i < asking,
      unspawned: i >= visible,
      ...(sc.spawning?.play && pos && "x" in pos && toCenter
        ? { order: [pos.x + toCenter[0] * ORD_IN, pos.y + toCenter[1] * ORD_IN] }
        : {}),
      // On the clock each comes in at its own time.
      ...(sc.spawning?.play && spawned == null ? { delay: 0.3 + i } : {}),
    };
  });
}

/** What answer `r` of step `st` revealed: its attack, and the rocks it broke. An attack that
    follows the party (revealOnSpot) goes where the party went: your click when it was correct, else
    the correct spot. A result is already turned, so it is not turned again. */
function revealOf(st: Step, r: StepResult, quarterTurns: number): Overlay[] {
  return [
    ...(st.reveal?.map((o) => rotOverlay(o, quarterTurns)) ?? []),
    ...(st.revealOnSpot ? st.revealOnSpot(r.correct ? r.spot : zoneCenter(r.zone)) : []),
  ];
}

/** The cues of step `st`, turned. */
function cueOf(st: Step, quarterTurns: number): Overlay[] {
  return (st.cue ?? []).map((o) => rotOverlay(o, quarterTurns));
}

/** The scene's pieces (its rocks as they are now), what the last answer revealed, and the cues
    shown so far, with step `asked` asked. */
function piecesShown(
  sc: Scene,
  quarterTurns: number,
  results: readonly StepResult[],
  showLast: boolean,
  asked: number,
): { scenePieces: Overlay[]; revealed: Overlay[]; cuePieces: Overlay[] } {
  const n = results.length;
  const reveal = (i: number) => revealOf(sc.steps[i], results[i], quarterTurns);
  const cue = (i: number) => cueOf(sc.steps[i], quarterTurns);
  // Cues show with their step's question and stay, each piece in its layer, unless `until` takes
  // it off as it does a scene piece.
  const cuePieces = sc.steps
    .slice(0, asked + 1)
    .flatMap((_, i) => cue(i))
    .filter((o) => o.until == null || n <= o.until);
  const sceneOverlays = sc.overlays
    .filter((o) => o.spawn == null && (o.until == null || n <= o.until))
    .map((o) => rotOverlay(o, quarterTurns));
  // Each rock as it is now: the scene's, then each step's cue and answer in turn, the last piece at
  // a spot winning. A rock stays as the last cue or answer left it, so once a hit breaks or removes
  // it, it never comes back whole.
  const rocks = latestRocks([
    ...sceneOverlays,
    ...sc.steps.slice(0, Math.max(asked + 1, n)).flatMap((_, i) => [...(i <= asked ? cue(i) : []), ...(i < n ? reveal(i) : [])]),
  ]);
  return {
    scenePieces: [...sceneOverlays.filter((o) => o.t !== "rock"), ...rocks],
    revealed: showLast && n > 0 ? reveal(n - 1) : [],
    cuePieces,
  };
}

/** The index of your last click: the last answer that was not missed, or -1. */
function lastClick(results: readonly StepResult[]): number {
  return results.reduce((at, r, i) => (r.missed ? at : i), -1);
}

/** What tetherPieces reads: the scene and your answers, the step asked, and where the others stand. */
interface TetherPiecesInput {
  scene: Scene;
  quarterTurns: number;
  results: readonly StepResult[];
  showLast: boolean;
  /** The step asked. */
  asked: number;
  sizes: ArenaSizes;
  /** Where the other players stand. */
  // TS note: ReadonlyMap is a Map the function can read but not change, like IReadOnlyDictionary in C#.
  others: ReadonlyMap<Role, Point>;
}

/** Your tether and the tethers the others have or take, in Practice, where `others` stand. */
function tetherPieces({
  scene: sc,
  quarterTurns,
  results,
  showLast,
  asked,
  sizes,
  others,
}: TetherPiecesInput): Pick<ArenaPieces, "yourTether" | "tetherMark" | "otherTethers" | "taken"> {
  const n = results.length;
  const mine = lastClick(results);
  const lastSpot = mine >= 0 ? results[mine].spot : undefined;
  // Your tether, from its portal to where you stand: your last click, or your mark before the
  // first. It shows once its step (`fromStep`) is asked.
  const yours = sc.tethers?.you;
  const tetherMark = yours && n === 0 && !yours.fromStep ? yours.you : undefined;
  // The tethers a player takes: each to its player once they stand on its line, else to its
  // rock. They show from their step until the step whose hit resolves them is answered, and on
  // that answer while no next question is asked (at the end, or after an incorrect answer), to
  // show who took each one.
  const takes = sc.tethers?.take;
  const resolve = sc.tethers?.resolveStep;
  const onResolveAnswer = showLast && n === (resolve ?? -1) + 1 && (asked < n || n >= sc.steps.length);
  const takesShown = Boolean(takes && asked >= (takes.fromStep ?? 0) && (resolve == null || n <= resolve || onResolveAnswer));
  const youNow = lastSpot ?? youStart(sc, quarterTurns, sizes) ?? undefined;
  return {
    ...(yours && asked >= (yours.fromStep ?? 0)
      ? { yourTether: { portal: yours.portal, to: lastSpot ?? [yours.you.x, yours.you.y], fixed: yours.fixed } }
      : {}),
    ...(tetherMark ? { tetherMark } : {}),
    otherTethers: [...others].flatMap(([who, at]) => {
      const portal = sc.tethers?.party?.[who];
      return portal ? [{ who, portal: rot(portal, quarterTurns), at }] : [];
    }),
    taken: takesShown
      ? (takes?.lines ?? []).map((t) => {
          const line = rotTakeTether(t, quarterTurns);
          return { line, to: takeTetherEnd(line, t.by === sc.party?.role ? youNow : others.get(t.by)) };
        })
      : [],
  };
}

/** A head marker (stack, spread or meteor), on its player until the step is answered, and the
    markers on the other players while its step is asked: on the one who has it and those it
    `also` names, or with `all` on every one of them. On the clock yours rides on your moving
    marker, and one on another player of the party rides on that player, so neither is drawn
    here. */
function headMarkPieces(
  sc: Scene,
  quarterTurns: number,
  n: number,
  lastSpot: Point | undefined,
  others: ReadonlyMap<Role, Point>,
  onClock: boolean,
): { head?: HeadMark; marked: [Role, Point][] } {
  const marker = sc.headMark;
  if (marker === undefined || n !== (marker.stepIndex ?? 0)) return { marked: [] };
  const onParty = Boolean(sc.party && !marker.you);
  const marked = [...others].filter(([who]) => marker.all || (onParty && who === marker.on.label) || marker.also?.includes(who));
  if (onParty || (marker.you && onClock)) return { marked };
  const mark =
    marker.follow && lastSpot
      ? { ...marker.on, x: lastSpot[0], y: lastSpot[1] - (marker.you ? 0 : HEAD_BESIDE) }
      : rotOverlay(marker.on, quarterTurns);
  return { head: { mark, marker }, marked };
}

/** Your mark before your first click, when the scene draws it itself: your tether's mark, your
    head marker or a mark of its own. Else null. */
function drawnMark(sc: Scene, quarterTurns: number, tetherMark: Mark | undefined, head: HeadMark | undefined): Point | null {
  if (tetherMark) return [tetherMark.x, tetherMark.y];
  if (head?.marker.you) return [head.mark.x, head.mark.y];
  const own = sc.overlays.find((o) => o.t === "mark" && o.label === sc.party?.role);
  return own?.t === "mark" ? rot([own.x, own.y], quarterTurns) : null;
}

/** How far another player's start may move to make room for your mark, in arena units: they stay
    by the spot the scene gives, on the same tower or platform. The app's choice. */
const START_NUDGE = 7;

/** The other players' starts, with each one that stands on your mark (`you`), closer than
    STACK_APART, moved to the nearest point OFF_OTHERS from it, close to their own start and STACK_APART from the rest (clearOf). The
    same map when nobody stands on you. The players in `keep` never move. */
function offYou(others: Map<Role, Point>, you: Point, keep: readonly Role[]): Map<Role, Point> {
  const out = new Map(others);
  let moved = false;
  for (const [who, p] of others) {
    if (keep.includes(who) || dist(p, you) >= STACK_APART) continue;
    const rest = [...out].flatMap(([x, q]) => (x === who ? [] : [q]));
    const q = clearOf(p, (c) => dist(c, p) <= START_NUDGE && rest.every((r) => dist(c, r) >= STACK_APART), [you]);
    if (q !== p) {
      out.set(who, q);
      moved = true;
    }
  }
  return moved ? out : others;
}

/** Where you stand now: your last click (thrown on, when its step had a knockback), or before
    your first click, `before`. */
function standingAt(sc: Scene, quarterTurns: number, results: readonly StepResult[], before: Point | null): Point | null {
  const i = lastClick(results);
  if (i < 0) return before;
  const clicked = results[i].spot;
  const knock = sc.steps[i].knock;
  return knock ? thrownTo(rot(knock.from, quarterTurns), knock.dist, clicked) : clicked;
}

/** The puddles you dropped and the pieces steps leave behind, in step order. The puddles dropped
    before the last step with clearDrops (up to the one asked) are gone. A puddle goes off two
    steps after it drops, or when a step with puddlesOff is asked: it fades out then. On the clock
    `wentOff` says when. A puddle with no end to its life (an Ecliptic fire puddle) stays. */
function dropsOf(
  sc: Scene,
  results: readonly StepResult[],
  asking: number,
  asked: number,
  wentOff: ((i: number) => boolean) | undefined,
): Drop[] {
  const n = results.length;
  const kept = sc.steps.slice(0, asking + 1).reduce((from, st, i) => (st.clearDrops ? i : from), 0);
  const allOff = sc.steps.slice(0, asked + 1).some((st) => st.puddlesOff);
  const drops: Drop[] = [];
  results.forEach((r, i) => {
    const puddle = sc.steps[i].drop;
    if (r.drop && puddle && i >= kept) {
      const fading = wentOff ? wentOff(i) : Number.isFinite(puddle.life) && (allOff || i <= n - 2);
      drops.push({ stepIndex: i, at: r.drop, r: puddle.r, fading });
    }
    const leave = sc.steps[i].leave;
    if (leave) drops.push({ stepIndex: i, leave });
  });
  return drops;
}
