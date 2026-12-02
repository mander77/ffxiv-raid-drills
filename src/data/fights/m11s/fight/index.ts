// The full-fight run-through: one random scenario, laid out on the fight clock.
// Times and ability names come from the cactbot timeline for M11S
// (ui/raidboss/data/07-dt/raid/r11s.txt), with its branch offsets removed.
// It covers the whole fight, from the pull to the enrage (Heartbreaker at 10:59.6, `ENRAGE`).
// Each phase builds its own segments (phase1.ts to phase4.ts); the random parts are rolled in
// the order fightFor calls them.

import { partyOf } from "../../../../lib/party";
import { newCode, withSeed } from "../../../../lib/random";
import { nearClock } from "../../../../lib/time";
import type { FightBuild, FightSeg, SlotName } from "../../../../types";
import { FIGHT_END } from "../abilities";
import { CROWN_STRIPS } from "../attacks";
import { cactbot, castStart } from "../sources";
import { fightEvents } from "./events";
import { drawVoidStacks, phase1 } from "./phase1";
import { meteorRocks, phase2, wallOfFireCrowds } from "./phase2";
import { arenaSplit, drawMassiveStack, phase3 } from "./phase3";
import { drawEcliptic, eclipticRolls, heartbreakKick, phase4 } from "./phase4";
import { type M11sChoices, orderIn, orderText, type Picks, RANDOM } from "./picks";

export { CHOICE_ROWS, type M11sChoices, m11sChoices, type Picks, RANDOM } from "./picks";

/** One M11S full fight, as buildFight builds it. `code` rebuilds the same fight: the same
    weapons, the same stack or spread, and so on. `platforms.split` runs from Flatliner to the Crown of
    Arcadia that joins the arena again. `picks` says how each random part came out; `choices` is
    what the player asked for, so a link can carry it. */
export interface M11sBuild extends FightBuild {
  crowd: FightSeg[];
  picks: Picks;
  choices: M11sChoices;
}

/** How long after a weapon hits the boss turns to face the next one. The app's choice, not a fight
    time: cactbot has only the jump, 2 seconds before the next hit, and the hits are about 5
    seconds apart, so he turns well before he jumps. */
export const TURN_AFTER = 1.0;

/* One fight. The random parts stay consistent: the second Raw Steel Trophy uses the other
   weapon, and the second Void Stardust ends the other way from the first. The same code and
   choices always build the same fight. */
export function buildFight(s: SlotName, code = newCode(), choices: M11sChoices = RANDOM): M11sBuild {
  return withSeed(code, () => fightFor(s, code, choices));
}

/* The phases in the order their random parts are rolled. Phases 2 to 4 are built after Phase 1 on
   purpose, so a fight code made before they existed still replays the same Phase 1. Each later
   part is built after the ones before it, so they keep their codes. */
function fightFor(s: SlotName, code: string, c: M11sChoices): M11sBuild {
  const p1 = phase1(s, c);
  const ecl = eclipticRolls(s, c);
  const crowd = wallOfFireCrowds(s);
  const segs: FightSeg[] = [...p1.segs, ...phase2(s), ...phase3(s), ...phase4(s, ecl)];
  const split = arenaSplit(s, c, segs);
  segs.push(...split.rounds);
  const { seg: kickSeg, kick } = heartbreakKick(s, c);
  segs.push(kickSeg);
  drawEcliptic(s, segs, ecl);
  drawMassiveStack(s, segs, split);
  drawVoidStacks(s, segs, p1);
  // TS note: sort with a compare function, like List.Sort(Comparison) in C#. It keeps equal items in order.
  segs.sort((a, b) => a.from - b.from);
  /* A Practice scene can mark where you stand (Arena Split's towers mark where you ended the
     last round). The fight draws you as the moving marker, so it drops your own mark. */
  for (const seg of segs) seg.scene = { ...seg.scene, overlays: seg.scene.overlays.filter((o) => !(o.t === "mark" && o.label === s)) };
  const { w1, w2, stackFirst, U } = p1,
    { t1 } = split,
    { fireball, meteors, wall, corner } = ecl;
  const melee = partyOf(s).role === "Melee",
    tank = partyOf(s).role === "Tank";
  const events = fightEvents(w1, w2, fireball);
  const picks: Picks = {
    raw: w1,
    void: stackFirst ? "stack" : "spread",
    set1: orderIn(p1.A1),
    set2: orderIn(p1.A2),
    ult: U.cw ? "cw" : "ccw",
    tether: t1 ? "first" : "second",
    fireball: ecl.four ? "four" : "two",
    meteors,
    wall,
    kick,
  };
  const summary =
    "Raw Steel Trophy: " +
    w1 +
    " first, then " +
    w2 +
    ". Assault Evolved at " +
    nearClock(cactbot("Assault Evolved")) +
    ": " +
    orderText(picks.set1).toLowerCase() +
    ". At " +
    nearClock(cactbot("Assault Evolved", 2)) +
    ": " +
    orderText(picks.set2).toLowerCase() +
    ". Void Stardust: " +
    (stackFirst ? "stack first, then spread." : "spread first, then stack.") +
    " Ultimate Trophy Weapons: " +
    (U.cw ? "clockwise." : "counterclockwise.") +
    " Arena Split: your tether in the " +
    (t1 ? "first" : "second") +
    " round." +
    " Ecliptic Stampede: " +
    fireball +
    ", proximity AoEs " +
    meteors.toUpperCase().replace("-", " and ") +
    (melee
      ? ": you soak a two-player tower on its edge."
      : tank
        ? ": your tank tower, then your tether to the " + corner.toUpperCase() + " corner."
        : wall === "none"
          ? ", with no puddles: your tether to the " + corner.toUpperCase() + " corner."
          : ", with your puddles along the " + wall + " wall.") +
    " Heartbreak Kick: " +
    (kick === "party" ? "the party soaks it." : "the tanks soak it with invulns.");
  // The platform Arcadion Avalanche throws is gone from the slam until Crown of Arcadia.
  const avalanche = segs.find((seg) => seg.drills[0] === "m-avalanche"),
    gone = avalanche?.scene.platforms?.gone
      ? { side: avalanche.scene.platforms.gone.side, from: cactbot("Arcadion Avalanche") }
      : undefined;
  // Crown of Arcadia's outer strips show from its cast start until it joins the arena again: the
  // one on the platform that stayed (the other platform is gone).
  const join = {
    from: castStart("CrownOfArcadia", "Crown of Arcadia", 3),
    overlays: CROWN_STRIPS.filter((_o, i) => ["west", "east"][i] !== gone?.side),
  };
  return {
    segs,
    crowd,
    events,
    end: FIGHT_END,
    platforms: { split: [cactbot("Flatliner (split)"), cactbot("Crown of Arcadia", 3)], join, gone },
    rocks: meteorRocks(),
    summary,
    code,
    picks,
    choices: c,
  };
}
