# M11S: the melee spots (M1 and M2)

The spot list for issue #225: where M1 and M2 go at each step of each mechanic, with its source.
"Arena" means the spot the arena already draws for M1 and M2 (#217), from the source named in the
code. "Owner to give" means no source gives it.

Sources: wtfdig = `notes/m11s/strat.json` (wtfdig, Hector (Toxic/No Buddies), Fixed (3CJ));
Hector = Hector's M11S guide video (https://youtu.be/w1uuwzhyf5A); mini-guide = Hector's "Fixed
Stampede - M11S Mini-Guide"; decisions = `src/data/fights/m11s/decisions.md`
(and `docs/decisions.md` for the rules of the whole app).

## Phase 1

| Mechanic | Step | M1 | M2 | Source |
|---|---|---|---|---|
| Raw Steel Trophy: Axe | Spread | SW, just outside the hitbox (max melee) | SE, the same | wtfdig ("SW/SE max melee"); arena `AXE_SPREAD_SPOTS` |
| Raw Steel Trophy: Scythe | Stack | South, with the party, behind the boss | the same | wtfdig ("Stack South") |
| Assault Evolved, Ultimate Trophy Weapons | Sword | In H1's pocket (his left, on the side he jumped from), in light party 1's line stack | In H2's pocket (his right) | wtfdig ("G1 Left, G2 Right", same spot as the healer) |
| | Axe | Party Stack in the middle | the same | wtfdig ("Party stack out of AOE") |
| | Scythe | Close in, at the clock spot between the butt and the back (relative SW) | Between the point and the back (relative SE) | wtfdig ("Relative Southwest/Southeast"); `CLOCK` (M1 225, M2 135) |
| Void Stardust (both) | Puddles 1 to 3 | With the party: north (second time: behind the boss), each one clockwise, in max melee | the same | arena (with you); decisions |
| | Crushing Comet | Stack on the healer with the marker | the same | arena; decisions |
| | Comet (spread) | Fixed spot SW (first time), turned with the boss the second time (his back left) | Fixed spot SE (his back right) | decisions (owner, 2026-11-25): MT NW, OT NE, M1 SW, M2 SE |
| Dance of Domination: Pairs | Pair spot | Relative west, with MT, on the inner letter marker side | Relative east, with OT | wtfdig ("Relative West with MT / Use inner letter markers") |
| Ultimate Trophy Weapons: Tornadoes | Bait | West tornado, south side (with H1, who takes the north side) | South tornado, with OT | Hector 6:25; arena `TORNADO_BAIT_OF` |

## Phase 2

| Mechanic | Step | M1 | M2 | Source |
|---|---|---|---|---|
| Orbital Omen | All four steps | The same as the healer: at his side under the boss, Hector's dodge | the same | arena (with you); decisions |
| Meteorain: first set (melee bait) | Bait | Under the boss, one of the two closest | the same | wtfdig ("Melees close to bait meteors") |
| | Drop | NE, in max melee (the NE rock, 20 units out) | SW, in max melee (15.5 units out, the start of the SW row) | wtfdig; Hector 9:02 to 12:04; decisions; `METEOR_ROCKS` |
| | First Line Stack (NW) | Stays by the NE rock: not in the stack | Stays by the SW rock | wtfdig spot; arena |
| Meteorain: second set | Line Stack | NE, behind the NE rock | the same | wtfdig ("Stand in NE line stack behind meteor"); arena `NE_STACK_AT` |
| Meteorain: third set | Line Stack | NW, behind the NW rock | the same | wtfdig |
| Meteorain: last set | Line Stack, then hide | Behind the NE rock, then SW behind the row of rocks | the same | wtfdig ("Run SW after to hide"); arena (with you) |

## Phase 3 (Arena Split)

Melee follow the same rules as the healers, in their own light party: light party 1 west, light
party 2 east; healers and melee south. M1 shares the SW tower with H1, M2 the SE tower with H2.
Who has a tether is random each round, so the drill rolls it for the melee as it does for you.

| Mechanic | Step | M1 | M2 | Source |
|---|---|---|---|---|
| Lineup | Before Flatliner | Close to the boss, west side, a little south (with H1) | East side (with H2) | Hector 12:05; arena |
| | Lineup | West platform, south end | East platform, south end | wtfdig, Hector |
| First Towers | Tower | SW tower, with H1. Where in it: by your tether, as for the healer | SE tower, with H2 | wtfdig, Hector 13:00 to 15:40 |
| Fire Breath, puddles, lineup | All steps | The same rules as the healer (tether or marker) | the same | wtfdig, Hector |
| Second Towers | Tower | The quadrant you ended in | the same | wtfdig |
| Massive Meteor | Stack | Inner edge of your platform, so you can hit the boss | the same | arena; Learn card |
| Arcadion Avalanche | Both steps | The same rules as the healer | the same | wtfdig, Hector |

## Phase 4

| Mechanic | Step | M1 | M2 | Source |
|---|---|---|---|---|
| Ecliptic Stampede | Start | Under the boss, with the tanks. Melee never get puddles | the same | wtfdig ("Melees + Tanks in") |
| | Towers | The first two-player tower clockwise from A, on its edge nearest the boss | The first counterclockwise from A | wtfdig; mini-guide 0:24 to 1:20; decisions |
| | Tethers | No tether (the player dead center takes it). Wait inside the hitbox, SW | SE | Hector 20:40; arena `eclEnd` |
| Two-way Fireball | Bait | West Line Stack, on the hitbox | East Line Stack, on the hitbox | wtfdig ("Bait on hitbox ring West/East"); decisions (owner, Nov 25) |
| Four-way Fireball | Bait | SW, on the hitbox | SE, on the hitbox | wtfdig ("Bait on hitbox ring Southwest/Southeast") |
| Heartbreak Kick: party soaks | All three sets | In the tower, with the party | the same | decisions |
| Heartbreak Kick: tanks invuln | All three sets | Anywhere in max melee (out of the tower). The arena shows M1 back left | Back right | Owner, 2026-11-28. The tower is 4 yalms (BossMod `HeartbreakKickTower`), inside the boss's 5-yalm hitbox, so all of max melee is out of it |

## The owner's answers (2026-11-28)

1. Heartbreak Kick, "Tanks invuln": a melee's correct area is all of max melee.
2. Melee uptime: no extra rule. Melee answers follow wtfdig and the guides.
