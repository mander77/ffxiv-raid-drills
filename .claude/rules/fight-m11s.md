---
paths:
  - "src/data/fights/m11s/**"
  - "test/data/fights/m11s/**"
  - "notes/m11s/**"
---

# M11S (The Tyrant, Savage)

Read `src/data/fights/m11s/decisions.md` before you change a mechanic, a position or a strat of
this fight. It holds the owner's decisions, fight facts and strat corrections for M11S only.
`docs/decisions.md` holds the decisions for the whole app.

## Strat and sources

- Positions follow the owner's static, which uses the wtfdig guide:
  https://wtfdig.info/74/m11s#hector:hector:fixed (Hector/Toxic, Hector No Buddies split,
  Fixed (3CJ) Ecliptic).
- Fight times come from the cactbot timeline (`r11s.txt`), attack sizes and shapes from the
  BossMod module (`RM11STheTyrant`). `src/data/fights/m11s/sources.ts` reads them.
- New attack sizes go in `src/data/fights/m11s/attacks.ts`, not in a drill or a picture.

## The fight's folder

```text
src/data/fights/m11s/  M11S, one folder per fight:
  index.ts           M11S's FightData: joins the files below for the site. The shared code reads
                     only this.
  fightInfo.ts       the fight's names and the strats (FIGHT_INFO), for the header and Home
  decisions.md       the owner's decisions and fight facts for M11S only
  drills.ts          the Practice drills (DRILLS) only: each one's id, title, kind and job types, and
                     its build: one function from its mechanic's scenes.ts (danceDrill...); and
                     drillById, which the fight's own code and tests use. A test of shared code
                     finds a drill with practiceDrill(fight, id) (src/lib/reference.ts)
  mechanics/         what the drills, the pictures and the full fight build from, one folder per
                     area of the fight, each with plan.ts, zones.ts, scenes.ts, pictures.ts and
                     index.ts (see "A mechanic folder" in CLAUDE.md), and one file they all share:
    shared.ts        the boss (BOSS), the spot just outside his hitbox (OUTSIDE)
    weapons/         jump sets (JumpWeapon, buildJumpSet, with one step builder per weapon:
                     axeStep, scytheStep, swordStep): Assault Evolved, Ultimate Trophy
                     Weapons and its tornadoes, the held weapon and Raw Steel Trophy
    void/            Void Stardust (puddles, Comet, Crushing Comet) and Orbital Omen
    dance/           Dance of Domination: the floor cuts and the pair spots
    ecliptic/        Ecliptic Stampede for every job type, and Heartbreak Kick
    split/           Arena Split (plans, towers, portal lines), Massive Meteor, Arcadion Avalanche
    meteorain/       Meteorain (rocks, Fatality tethers, line stacks; TETHER_SETS: what
                     happens in each set with tank tethers)
    wall/            Great Wall of Fire: the tank drills, the first time with the MT's invuln,
                     and the crowd scene for the players who do not play it
  rules.ts           rule lines that a drill, a Learn card or the timeline share, written once
                     (the Great Wall of Fire tank rules, the Void Stardust ending and the far
                     weapon line, the Ecliptic towers...). A line two places show goes here.
  spots.ts           each role's spot in words, for the mechanics whose spots a drill, a Learn card
                     and the timeline all name (the Raw Steel axe spread, the Dance pairs, Comet,
                     the meteor drops, Ecliptic Stampede). A card's incorrect answer reads another
                     role's spot (otherLightParty) rather than typing it again
  pictures/          Learn card pictures: index.ts (LEARN_PICTURES, from every mechanic
                     folder's pictures.ts), helpers.ts (what several mechanics share: the attacks
                     an answer assumes at M11S's sizes, FAKE, and fromDrill) and
                     others.ts (the pictures of a mechanic with no folder: Charybdistopia)
  cards/             the quiz cards: learn/ (the Learn cards, one file per mechanic folder, and
                     others.ts; each exports its mechanics, a LearnGroup each: a chip's name and
                     cards. learn/index.ts lists them in chip order and builds LEARN_CARDS and
                     LEARN_GROUPS), index.ts (TIMELINE_CARDS, built by the engine's timelineCards)
  fight/             the full fight: index.ts (buildFight), picks.ts (Picks, CHOICE_ROWS),
                     shared.ts, phase1.ts to phase4.ts (each phase's segments, due and jump times),
                     lines.ts (the timeline lines). fightFor calls the phases in the order they
                     roll their random parts: keep that order, or fight codes change
  timeline.ts        the fight timeline and "what you do" per row
  reference.ts       the Cheat Sheet's mechanics in fight order (REFERENCE): a Learn picture
                     and the Learn cards whose rules each one lists, its drills and Timeline card
  abilities.ts       the ability list and phases
  attacks.ts         M11S's attacks (spreadHit, towerHit, lineStack, gust...), each a standard attack
                     (src/lib/attacks.ts) at its BossMod size, and the sizes zones also use.
                     Put new attacks and sizes here.
  sources.json       the fight's sources: the cactbot and BossMod commits, the timeline, the
                     triggers, the module folder and its mechanic files, and "checked" (a person
                     checked it), and its extras (the Arena Split, the line of sight, the
                     Ultimate Trophy Weapons calls). The import reads it.
  sourceExtras.mjs   the import's parsers for those extras (sources.json names the file, as
                     "extrasModule"). Plain Node.js; the site does not read it.
  source.gen.ts      generated by npm run import:sources: the cactbot lines and the BossMod
                     abilities at the pinned commits. Never edit it by hand.
  sources.extra.gen.json  generated too: cactbot's triggers, BossMod's mechanic files and
                     BossMod's state list (<module>States.cs: the boss's states in fight order,
                     grouped by phase block, with delays, casts and the components each turns on
                     and off), in short, for the draft of a new fight. The site does not read it.
  sources.ts         the links to the sources, and the lookups into source.gen.ts: cactbot(name, n)
                     (the nth time of a line), bossmod(ability) (its cast and shape), castStart
```

The fight's own tests are in `test/data/fights/m11s/`, and its strat notes and guide video notes
in `notes/m11s/`.
