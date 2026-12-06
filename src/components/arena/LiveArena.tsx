import type { ReactNode } from "react";
import { useArenaSizes } from "../../hooks/useArenaSizes";
import { tagBox } from "../../lib/drawSizes";
import {
  rot,
  rotOverlay,
  rotTakeTether,
  rotZone,
  round2,
  stepZone,
  takeTetherEnd,
  thrownTo,
  unit,
  zoneCenter,
  zoneCorners,
} from "../../lib/geometry";
import { isWeapon, pastEndsOf, pieceLayers } from "../../lib/layers";
import { markRole, partyOf } from "../../lib/party";
import { partyNow, youStart } from "../../lib/partyRoute";
import { bossFor } from "../../lib/practice";
import { latestRocks } from "../../lib/rocks";
import { type SplitEase, type SplitView, splitViewOf } from "../../lib/splitFrame";
import { cn } from "../../lib/utils";
import type { Boss, Overlay, Point, Scene, SlotName, StepResult, Zone } from "../../types";
import { Arena } from "./Arena";
import { HeadMarker } from "./HeadMarker";
import { Pieces } from "./Pieces";
import { Shape } from "./Shape";
import { TakenTether } from "./TakenTether";
import { Tether } from "./Tether";
import { TurningBoss } from "./TurningBoss";
import { ZoneArea } from "./ZoneArea";
import { ZoneLabel } from "./ZoneLabel";

/** How far in from a weapon, toward the arena center, its order number goes, so it stays clear
    of the weapon's name on the outer side. The app's choice. */
const ORD_IN = 10;

/** How far north of you a stack marker that follows the party stands, when another player has
    it. The app's choice: close, but clear of your own mark. */
const HEAD_BESIDE = 5;

export interface LiveArenaProps {
  scene: Scene;
  /** How many quarter turns the arena is turned. */
  quarterTurns: number;
  results: readonly StepResult[];
  /** Show the last answer on the floor: its area, its label and your click. */
  showLast: boolean;
  /** Show me: the correct area for the step asked, in blue with "Go here". */
  hint: boolean;
  /** Called with the spot you click, in arena units. Leave it out when the arena takes no clicks. */
  onPointClick?: (p: Point) => void;
  className?: string;
  /* The full fight sets the props below. */
  /** The boss, when the fight clock places him. Left out, he follows the answers. */
  boss?: Boss | null;
  /** Whether the puddle of step i has gone off, so it fades. Left out, a puddle fades two steps
      after it drops, or when a step with puddlesOff is asked, unless it stays for good (its life
      has no end). */
  wentOff?: (i: number) => boolean;
  /** Label the last correct answer "Correct spot". Watch the correct moves leaves it out: your marker
      walks into each spot. */
  correctLabel?: boolean;
  /** A click picks your spot, so the arena's name says "Click where you stand". Watch the correct
      moves leaves it out: there a click pauses the player. */
  pickSpot?: boolean;
  /** The correct area of your marker's next spot, in blue (Watch the correct moves). */
  target?: Zone | null;
  /** How many weapons have spawned on the fight clock. Each one shows as it spawns. Left out,
      the scene's `spawning.ahead` rule shows them. */
  spawned?: number;
  /** Attacks the fight draws on the floor (a fire trail going off), clipped to the arena. */
  floor?: ReactNode;
  /** What the fight draws over the arena: the flash of a hit, the countdown ring, a tank buster. */
  effects?: ReactNode;
  /** Your moving marker, on top of everything. It draws your tether too, so the arena leaves it out. */
  runner?: ReactNode;
  /** The other players moving on the fight clock, under your marker. With a runner, the arena does
      not draw the party itself. */
  party?: ReactNode;
  /** What the split arena frames, from your moving marker. Left out, it frames the platform you
      stand on, from your answers. */
  view?: SplitView;
  /** The fight clock's ease to a new framing (see Arena). */
  ease?: SplitEase;
}

/** The arena of a Practice mechanic: its pattern, your answers, the puddles you dropped and the
    boss. Each weapon is its own group, so it fades once it has resolved, and in a mechanic that
    shows its spawns, the weapons appear one at a time. */
export function LiveArena({
  scene: sc,
  quarterTurns,
  results,
  showLast,
  hint,
  onPointClick,
  className,
  boss: placed,
  wentOff,
  correctLabel = true,
  pickSpot = true,
  target,
  spawned,
  floor,
  effects,
  runner,
  party,
  view,
  ease,
}: LiveArenaProps) {
  const reach = useArenaSizes();
  const n = results.length;
  const done = n >= sc.steps.length;
  const asking = showLast ? n - 1 : n;

  // The scene's own pieces: the weapons with a spawn index each get their own group.
  const groups: Overlay[][] = [];
  for (const o of sc.overlays) {
    if (o.spawn == null) continue;
    groups[o.spawn] ??= [];
    groups[o.spawn].push(o);
  }
  // Weapons that resolved fade; the one just answered stays until the next step. On the fight
  // clock each weapon shows as it spawns; with `spawning.ahead`, each answered step brings in one more.
  const gone = showLast ? n - 1 : n;
  const visible = spawned ?? (sc.spawning?.ahead != null ? sc.spawning?.ahead + n : Number.POSITIVE_INFINITY);
  const boss = placed === undefined ? bossFor(sc, quarterTurns, n, showLast) : placed;
  const bossAt: Point | null = boss ? [boss.x, boss.y] : null;
  const weapons = groups.map((g, i) => {
    const pos = g.find(isWeapon);
    // The weapon he stands on needs no name: his ring on its icon says which one it is.
    const at = pos && "x" in pos ? rotOverlay(pos, quarterTurns) : undefined;
    const onBoss = boss && at && "x" in at && Math.hypot(at.x - boss.x, at.y - boss.y) < 0.5;
    const pieces = onBoss ? g.filter((o) => o.t !== "tag") : g;
    return (
      <g
        // biome-ignore lint/suspicious/noArrayIndexKey: a weapon's spawn index is its identity.
        key={i}
        className={cn("spawn", i < gone && "gone", i >= visible && "later")}
        // Practice plays the spawns one second apart. On the clock each comes in at its own time.
        style={sc.spawning?.play && spawned == null ? { animationDelay: `${0.3 + i}s` } : undefined}
      >
        {pieces.map((o, j) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the pieces of a weapon never change order.
          <Shape key={j} overlay={rotOverlay(o, quarterTurns)} />
        ))}
        {sc.spawning?.play && pos && "x" in pos && (
          <text
            className="ord"
            x={round2(pos.x + unit([50 - pos.x, 50 - pos.y])[0] * ORD_IN)}
            y={round2(pos.y + unit([50 - pos.x, 50 - pos.y])[1] * ORD_IN)}
          >
            {i + 1}
          </text>
        )}
      </g>
    );
  });

  // What answer i revealed: its attack, and the rocks it broke. An attack that follows the party
  // (revealAt) goes where the party went: your click when it was correct, else the correct spot. A
  // result is already turned by k, so it is not turned again.
  const revealOf = (i: number): Overlay[] => {
    const r = results[i];
    const st = sc.steps[i];
    return [
      ...(st.reveal?.map((o) => rotOverlay(o, quarterTurns)) ?? []),
      ...(st.revealAt ? st.revealAt(r.correct ? r.p : zoneCenter(r.z)) : []),
    ];
  };
  // What the last answer revealed goes under the weapons, so their icons stay sharp.
  const last = showLast ? results[n - 1] : undefined;
  const lastStep = last ? sc.steps[n - 1] : undefined;
  const revealed = last ? revealOf(n - 1) : [];
  const reveal = pieceLayers(revealed.filter((o) => o.t !== "rock"));
  // After a correct answer the next question is already asked; after an incorrect one it waits
  // for Next step.
  const asked = showLast && !results[n - 1]?.correct ? n - 1 : n;
  // Cues show with their step's question and stay, each piece in its layer, unless `until` takes
  // it off as it does a scene piece. Their floor pieces go over the puddles.
  const cueOf = (i: number): Overlay[] => (sc.steps[i].cue ?? []).map((o) => rotOverlay(o, quarterTurns));
  const cuePieces = sc.steps
    .slice(0, asked + 1)
    .flatMap((_, i) => cueOf(i))
    .filter((o) => o.until == null || n <= o.until);
  // The scene's pieces, but its rocks.
  const sceneOverlays = sc.overlays
    .filter((o) => o.spawn == null && (o.until == null || n <= o.until))
    .map((o) => rotOverlay(o, quarterTurns));
  // Each rock as it is now: the scene's, then each step's cue and answer in turn, the last piece at
  // a spot winning. A rock stays as the last cue or answer left it, so once a hit breaks or removes
  // it, it never comes back whole.
  const rocks = latestRocks([
    ...sceneOverlays,
    ...sc.steps.slice(0, Math.max(asked + 1, n)).flatMap((_, i) => [...(i <= asked ? cueOf(i) : []), ...(i < n ? revealOf(i) : [])]),
  ]);
  const scenePieces = [...sceneOverlays.filter((o) => o.t !== "rock"), ...rocks];
  const base = pieceLayers(scenePieces);

  // Your tether, from its portal to where you stand: your last click, or your mark before the first.
  // It shows once its step (`from`) is asked.
  const mine = runner === undefined ? sc.tethers?.you : undefined;
  const lastSpot = [...results].reverse().find((r) => !r.missed)?.p;
  const tetherTo: Point | undefined = mine && (lastSpot ?? [mine.you.x, mine.you.y]);
  // A head marker (stack, spread or meteor), on its player until the step is answered. Yours rides
  // on your moving marker in the full fight, so it is not drawn here then.
  const head = sc.headMark;
  // The other players, where they stand now (Practice). On the fight clock they move by themselves.
  const others = runner === undefined ? partyNow(sc, quarterTurns, results, reach, reach.rock ?? 0) : new Map<SlotName, Point>();
  // The tethers a player takes (Practice; the fight clock moves them with its players): each to
  // its player once they stand on its line, else to its rock. They show from their step until the
  // step whose hit resolves them is answered, and on that answer while no next question is asked
  // (at the end, or after an incorrect answer), to show who took each one.
  const takes = runner === undefined ? sc.tethers?.take : undefined;
  const resolve = sc.tethers?.resolve;
  const onResolveAnswer = showLast && n === (resolve ?? -1) + 1 && (asked < n || n === sc.steps.length);
  const takesShown = Boolean(takes && asked >= (takes.from ?? 0) && (resolve == null || n <= resolve || onResolveAnswer));
  const youNow = lastSpot ?? youStart(sc, quarterTurns, reach) ?? undefined;
  const taken = takesShown
    ? (takes?.lines ?? []).map((t) => {
        const line = rotTakeTether(t, quarterTurns);
        return { line, to: takeTetherEnd(line, t.by === sc.party?.slot ? youNow : others.get(t.by)) };
      })
    : [];
  // The other players' tethers, each from its portal to where its player stands now.
  const otherTethers = [...others].flatMap(([who, at]) => {
    const portal = sc.tethers?.party?.[who];
    return portal ? [{ who, portal: rot(portal, quarterTurns), at }] : [];
  });
  // A marker on another player of the party rides on that player, so it is not drawn here.
  const onParty = Boolean(head && sc.party && !head.you);
  const headOn =
    head && results.length === (head.at ?? 0) && !(head.you && runner !== undefined) && !onParty
      ? head.follow && lastSpot
        ? { ...head.on, x: lastSpot[0], y: lastSpot[1] - (head.you ? 0 : HEAD_BESIDE) }
        : rotOverlay(head.on, quarterTurns)
      : undefined;
  // Your own mark before your first click (Practice), where you stand then, like the others: the
  // mechanic's start or your rest spot. A scene that draws your mark itself (your last spot, your
  // tether's mark or your head marker) shows it instead.
  const tetherMark = Boolean(mine && results.length === 0 && !mine.from);
  const drawsYou = tetherMark || Boolean(headOn && head?.you) || sc.overlays.some((o) => o.t === "mark" && o.label === sc.party?.slot);
  const myStart = runner === undefined && results.length === 0 && !drawsYou ? youStart(sc, quarterTurns, reach) : null;
  // The markers on the other players while the head mark's step is asked: on the one who has it
  // and those it `also` names, or with `all` on every one of them.
  const headAsked = head && results.length === (head.at ?? 0);
  const marked = headAsked ? [...others].filter(([who]) => head.all || (onParty && who === head.on.label) || head.also?.includes(who)) : [];

  // The puddles dropped before the last step with clearDrops (up to the one asked) are gone. A
  // puddle goes off two steps after it drops, or when a step with puddlesOff is asked: it fades
  // out then. A puddle with no end to its life (an Ecliptic fire puddle) stays.
  const kept = sc.steps.slice(0, asking + 1).reduce((from, st, i) => (st.clearDrops ? i : from), 0);
  const allOff = sc.steps.slice(0, asked + 1).some((st) => st.puddlesOff);
  const drops: ReactNode[] = [];
  results.forEach((r, i) => {
    const puddle = sc.steps[i].drop;
    if (r.drop && puddle && i >= kept)
      drops.push(
        <circle
          // biome-ignore lint/suspicious/noArrayIndexKey: a puddle belongs to its step, which never moves.
          key={`drop-${i}`}
          className={cn("drop", (wentOff ? wentOff(i) : Number.isFinite(puddle.life) && (allOff || i <= n - 2)) && "fading")}
          cx={round2(r.drop[0])}
          cy={round2(r.drop[1])}
          r={puddle.r}
        />,
      );
    const leave = sc.steps[i].leave;
    if (leave)
      drops.push(
        // biome-ignore lint/suspicious/noArrayIndexKey: a piece left behind belongs to its step, which never moves.
        <Shape key={`leave-${i}`} overlay={leave} />,
      );
  });
  const cues = pieceLayers(cuePieces.filter((o) => o.t !== "rock"));
  // The name tags on the arena: a zone's label keeps clear of them too.
  const tags = [...scenePieces, ...revealed, ...cuePieces].flatMap((o) => (o.t === "tag" ? [tagBox(o)] : []));

  // Show me: the correct area of the step asked.
  const hintStep = hint ? sc.steps[n] : undefined;
  const hintBase = hintStep ? stepZone(hintStep, [...results]) : undefined;
  const hintZone = hintBase ? rotZone(hintBase, quarterTurns) : undefined;

  // During the split the arena frames your platform: where you stand now, the last answer (your
  // click, and the correct area when it was not) and the area Show me gives all stay in view.
  const lastMine = results.reduce((at, r, i) => (r.missed ? at : i), -1);
  const clicked = lastMine >= 0 ? results[lastMine].p : undefined;
  const knock = lastMine >= 0 ? sc.steps[lastMine].knock : undefined;
  const ownMark = sc.overlays.find((o) => o.t === "mark" && o.label === sc.party?.slot);
  /** Where you stand now: your last click (thrown on, when its step had a knockback), or before
      your first click, your mark. */
  const here: Point | null = clicked
    ? knock
      ? thrownTo(rot(knock.from, quarterTurns), knock.dist, clicked)
      : clicked
    : mine && tetherMark
      ? [mine.you.x, mine.you.y]
      : headOn && head?.you
        ? [headOn.x, headOn.y]
        : ownMark?.t === "mark"
          ? rot([ownMark.x, ownMark.y], quarterTurns)
          : myStart;
  const keep: Point[] = [
    ...(here ? [here] : []),
    ...(last && !last.missed ? [last.p] : []),
    ...(last && !last.correct ? zoneCorners(last.z) : []),
    ...(hintZone ? zoneCorners(hintZone) : []),
  ];
  // The arena's two platforms, when the scene is on them.
  const plat = sc.platforms;

  return (
    <Arena
      label={arenaLabel(done, pickSpot && onPointClick !== undefined)}
      split={plat !== undefined && (plat.splitAfter === undefined || n > plat.splitAfter)}
      view={view ?? splitViewOf(keep, reach.split)}
      ease={ease}
      pastEnds={pastEndsOf([...scenePieces, ...revealed, ...cuePieces])}
      gone={plat?.gone && n > plat.gone.after ? plat.gone.side : undefined}
      className={cn("live", done && "locked", sc.spawning?.play && "play", className)}
      onPointClick={done ? undefined : onPointClick}
      layers={{
        ground: (
          <>
            <Pieces pieces={reveal.ground} />
            <Pieces pieces={base.ground} />
            {floor}
          </>
        ),
        weapons: (
          <>
            <Pieces pieces={base.weapons} />
            {weapons}
          </>
        ),
        pushes: (
          <>
            <Pieces pieces={base.pushes} />
            <Pieces pieces={reveal.pushes} />
          </>
        ),
        drops: (
          <>
            {drops}
            <Pieces pieces={cues.ground} />
          </>
        ),
        tethers: (
          <>
            <Pieces pieces={base.tethers} />
            <Pieces pieces={reveal.tethers} />
            <Pieces pieces={cues.tethers} />
            {otherTethers.map(({ who, portal, at }) => (
              <Tether key={who} portal={portal} to={at} other />
            ))}
            {mine && tetherTo && asked >= (mine.from ?? 0) && <Tether portal={mine.portal} to={tetherTo} fixed={mine.fixed} />}
            {taken.map(({ line, to }) => (
              <TakenTether key={line.by} tether={line} to={to} other={line.by !== sc.party?.slot} />
            ))}
          </>
        ),
        zones: (
          <>
            {last && lastStep && (
              <ZoneArea zone={last.z} look={lastStep.lookAhead ? "later" : last.correct ? "correct" : "missedCorrect"} />
            )}
            {hintZone && hintStep && <ZoneArea zone={hintZone} look={hintStep.lookAhead ? "later" : "pick"} />}
            {target && <ZoneArea zone={target} look="pick" />}
          </>
        ),
        boss: boss && <TurningBoss boss={boss} />,
        party: (
          <>
            {[...others].map(([who, [x, y]]) => (
              <Shape key={who} overlay={{ t: "mark", x, y, label: who, role: markRole(partyOf(who).role) }} />
            ))}
            {marked.map(([who, [x, y]]) => (
              <HeadMarker key={`marker-${who}`} marker={head?.marker} x={x} y={y} n={head?.n} />
            ))}
            {party}
          </>
        ),
        labels: (
          <>
            {/* The areas' outlines again, over the players and the waymarks that stand in them. */}
            {last && lastStep && (
              <ZoneArea zone={last.z} look={lastStep.lookAhead ? "later" : last.correct ? "correct" : "missedCorrect"} edge />
            )}
            {hintZone && hintStep && <ZoneArea zone={hintZone} look={hintStep.lookAhead ? "later" : "pick"} edge />}
            {target && <ZoneArea zone={target} look="pick" edge />}
            <Pieces pieces={base.labels} />
            <Pieces pieces={reveal.labels} />
            <Pieces pieces={cues.labels} />
            {last && lastStep && (lastStep.lookAhead || correctLabel) && (
              <ZoneLabel zone={last.z} kind={lastStep.lookAhead ? "later" : "correct"} boss={bossAt} avoid={tags} />
            )}
            {hintZone && hintStep && <ZoneLabel zone={hintZone} kind={hintStep.lookAhead ? "later" : "go"} boss={bossAt} avoid={tags} />}
          </>
        ),
        marks: (
          <>
            <Pieces pieces={base.marks} />
            <Pieces pieces={reveal.marks} />
            <Pieces pieces={cues.marks} />
            {mine && tetherMark && <Shape overlay={mine.you} />}
            {headOn && head && (
              <>
                <Shape overlay={headOn} />
                <HeadMarker marker={head.marker} x={headOn.x} y={headOn.y} n={head.n} />
              </>
            )}
          </>
        ),
        effects,
        me: (
          <>
            {myStart && sc.party && (
              <g className="start" transform={`translate(${round2(myStart[0])} ${round2(myStart[1])})`}>
                <circle className="runhalo" r="4.2" />
                <Shape overlay={{ t: "mark", x: 0, y: 0, label: sc.party.slot, role: markRole(partyOf(sc.party.slot).role) }} />
              </g>
            )}
            {last && !last.missed && (
              <g
                className={cn("pick", last.correct ? "correct" : "incorrect")}
                transform={`translate(${round2(last.p[0])} ${round2(last.p[1])})`}
              >
                <circle className="halo" r="2.6" />
                <circle className="dot" r="1.1" />
              </g>
            )}
            {runner}
          </>
        ),
      }}
    />
  );
}

/** The arena's name for screen readers. A click picks a spot on a map, which keys cannot, so
    the name says what a click does. */
function arenaLabel(done: boolean, pickSpot: boolean): string {
  if (done) return "Arena map. The mechanic is done.";
  return pickSpot ? "Arena map. Click where you stand." : "Arena map.";
}
