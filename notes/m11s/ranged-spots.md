# M11S: the ranged spots (R1 and R2)

The spot list for issue #226: where R1 and R2 go at each step of each mechanic, with its source.
"Arena" means the spot the arena already draws for R1 and R2 (#217), from the source named in the
code. "Owner to give" means no source gives it: none is left.

Sources: wtfdig = `notes/m11s/strat.json` (wtfdig, Hector (Toxic/No Buddies), Fixed (3CJ));
Hector = Hector's M11S guide video (https://youtu.be/w1uuwzhyf5A); mini-guide = Hector's "Fixed
Stampede - M11S Mini-Guide"; decisions = `src/data/fights/m11s/decisions.md`
(and `docs/decisions.md` for the rules of the whole app).

## Phase 1

| Mechanic | Step | R1 | R2 | Source |
|---|---|---|---|---|
| Raw Steel Trophy: Axe | Spread | WSW, far out, at the west wall | ESE, far out, at the east wall | wtfdig ("WSW far", "ESE far"); arena `AXE_SPREAD_SPOTS` |
| Raw Steel Trophy: Scythe | Stack | South, with the party, behind the boss | the same | wtfdig ("Stack South") |
| Assault Evolved, Ultimate Trophy Weapons | Sword | In H1's pocket (his left), in light party 1's Light Party Stack | In H2's pocket (his right) | wtfdig ("Left facing boss", "Right facing boss") |
| | Axe | Party Stack in the middle | the same | wtfdig ("Party stack out of AOE") |
| | Scythe | Close in, relative NW: between the butt and his front | Relative NE: between the point and his front | wtfdig ("Relative Northwest", "Relative Northeast"); `CLOCK` (R1 315, R2 45) |
| Void Stardust (both) | Puddles 1 to 3 | With the party: north (second time: behind the boss), each one clockwise, in max melee | the same | arena (with you); decisions |
| | Crushing Comet | Stack on the healer with the marker | the same | arena; decisions |
| | Comet (spread) | Any open spot, as for the healers. Shown spot: the gap in front of the boss | Any open spot. Shown spot: the gap behind him | decisions ("healers and ranged take any open spot"; owner, 2026-11-27: R1 in front, R2 behind) |
| Dance of Domination: Pairs | Pair spot | Relative SW, the outer spot, with H1 | Relative SE, the outer spot, with H2 | wtfdig ("Relative Southwest with H1") |
| Ultimate Trophy Weapons: Tornadoes | Bait | North tornado, west side (MT takes its east side) | East tornado, north side (H2 takes its south side) | Hector 6:25; arena `TORNADO_BAIT_OF` (owner to check, as for every role) |

## Phase 2

| Mechanic | Step | R1 | R2 | Source |
|---|---|---|---|---|
| Orbital Omen | All four steps | The same as everyone: at his side under the boss, Hector's dodge | the same | arena (with you); decisions |
| Meteorain: first set | Line Stack | NW, behind the tanks, with the party | the same | wtfdig ("Stand in NW line stack") |
| Meteorain: second set | Line Stack | NE, behind the NE rock | the same | wtfdig ("Stand in NE line stack, then get ready to bait 3rd meteors"); arena `NE_STACK_AT` |
| Meteorain: third set (ranged bait) | Bait | Under the boss, one of the two closest | the same | wtfdig ("Bait meteor close"); Hector 11:02 |
| | Drop | Far SW, at the end of the SW row (in line with the other two rocks) | NE, in max melee | wtfdig ("drop SW far in line with other two meteors", "drop NE"); decisions (R1 57 units out, R2 18); `METEOR_ROCKS.sw3`, `ne2` |
| | Third Line Stack (NW) | Stays by the SW rock: not in the stack | Stays by the NE rock | wtfdig; arena |
| Meteorain: last set | Line Stack, then hide | Behind the NE rock, then SW behind the row of rocks | the same | wtfdig ("Party stack behind NE meteor", "Run SW after to hide"); arena (with you) |

## Phase 3 (Arena Split)

Ranged follow the same rules as everyone, in their own light party: light party 1 west, light
party 2 east; tanks and ranged north. R1 shares the NW tower with MT, R2 the NE tower with OT.
Who has a tether is random each round, so the drill rolls it for the ranged as it does for you.

| Mechanic | Step | R1 | R2 | Source |
|---|---|---|---|---|
| Lineup | Before Flatliner | Close to the boss, west side, a little north (with MT) | East side, a little north (with OT) | wtfdig ("Hector has Tank/Ranged North"); Hector 12:05; arena |
| | Lineup | West platform, north end | East platform, north end | wtfdig, Hector |
| First Towers | Tower | NW tower, with MT. Where in it: by your tether, as for every role | NE tower, with OT | wtfdig, Hector 13:00 to 15:40; arena `firstTower` |
| Fire Breath, puddles, lineup | All steps | The same rules as every role (tether or marker) | the same | wtfdig, Hector |
| Second Towers | Tower | The quadrant you ended in | the same | wtfdig |
| Massive Meteor | Stack | Inner edge of your platform, with the other three | the same | arena; Learn card |
| Arcadion Avalanche | Both steps | The same rules as every role | the same | wtfdig, Hector |

## Phase 4

| Mechanic | Step | R1 | R2 | Source |
|---|---|---|---|---|
| Ecliptic Stampede | Start | NW, outside, to bait the markers | NE, outside | wtfdig ("Northwest/Northeast to bait markers"); arena `ECL_START` |
| | Marked: puddles | The healers' rules: your safe corner's wall. A ranged marked with a healer takes the north wall; two ranged: the one closer to the proximity AoE crosses | the same | wtfdig; Hector 18:30; decisions; `northOf` |
| | Not marked: towers | Dead center of a two-player tower. H1 > H2 > R1 > R2: the first of the two in the middle goes clockwise from A, the other counterclockwise. So R1 goes clockwise only with R2; R2 always goes counterclockwise | the same | wtfdig ("H1 > H2 > R1 > R2 Clockwise priority"; R2: "take first tower CCw from A"); decisions |
| | Not marked: tether | Opposite your portal, then clockwise to the corner | the same | wtfdig ("Take tether opposite + CW"); mini-guide 2:15 |
| | Marked: wait | North wall NW of the boss, south wall NE | the same | decisions; arena `ECL_WAIT` |
| Two-way Fireball | Line Stack | North puddles: west. South puddles: east. Tether: your corner's side | the same | wtfdig ("North puddles = West, South puddles = East") |
| Four-way Fireball | Pair Stack | North puddles: NW on the hitbox. South puddles: NE. Tether: your corner's intercard, farther out | the same | wtfdig ("North puddles = Northwest, South puddles = Northeast"); mini-guide 2:25 |
| Heartbreak Kick: party soaks | All three sets | In the tower, with the party | the same | decisions |
| Heartbreak Kick: tanks invuln | All three sets | Anywhere out of the tower, as for the healers | the same | decisions ("With the tanks, any spot out of the tower is correct") |

## A fix the ranged need

- Ecliptic Stampede, "Towers and Tether": the drill decides clockwise as "you are H1, or H1 is
  not in the middle with you". That is right for H1 and H2, but not for R1: with H2 in the
  middle, H2 comes first in H1 > H2 > R1 > R2 and goes clockwise, so R1 goes counterclockwise.
  The ranged answers need the full priority order.
