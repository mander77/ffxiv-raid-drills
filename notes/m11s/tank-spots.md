# M11S: the tank spots (MT and OT)

The spot list for issue #224: where MT and OT go at each step of each mechanic, with its source.
"Arena" means the spot the arena already draws for MT and OT (#217), from the source named in the
code. "Owner to give" means no source gave it; the owner's answers (2026-11-29) are at the end.

Sources: wtfdig = `notes/m11s/strat.json` (wtfdig, Hector (Toxic/No Buddies), Fixed (3CJ));
Hector = Hector's M11S guide video (https://youtu.be/w1uuwzhyf5A); mini-guide = Hector's "Fixed
Stampede - M11S Mini-Guide"; decisions = `src/data/fights/m11s/decisions.md`
(and `docs/decisions.md` for the rules of the whole app).

## Phase 1

| Mechanic | Step | MT | OT | Source |
|---|---|---|---|---|
| Raw Steel Trophy: Axe | Shared Tank Buster | In front of the boss, stacked with OT | the same | wtfdig ("Stack for TB"); arena `AXE_TANK_SPOTS` |
| Raw Steel Trophy: Scythe | Tank cone | NW, for your own cone | NE | wtfdig ("NW for split TB", "NE for split TB"); arena `SCYTHE_TANK_SPOTS` |
| Assault Evolved, Ultimate Trophy Weapons | Sword | In H1's pocket (his left), in light party 1's Light Party Stack | In H2's pocket (his right) | wtfdig ("Left facing boss", "Right facing boss") |
| | Axe | Party Stack in the middle | the same | wtfdig |
| | Scythe | Close in, relative north: directly in front of the boss | Relative south: directly behind him | wtfdig ("Relative North", "Relative South"); `CLOCK` (MT 0, OT 180) |
| Void Stardust (both) | Puddles 1 to 3, Crushing Comet | With the party | the same | arena; decisions |
| | Comet (spread) | Fixed spot NW (turned with the boss the second time) | Fixed spot NE | decisions (owner, 2026-11-25): MT NW, OT NE, M1 SW, M2 SE |
| Dance of Domination: Pairs | Pair spot | Relative west, the inner spot, with M1 | Relative east, with M2 | wtfdig ("Relative West with M1 / Use inner letter markers") |
| Ultimate Trophy Weapons: Tornadoes | Bait | North tornado, east side (R1 takes its west side) | South tornado, west side (M2 takes its east side) | Hector 6:25; arena `TORNADO_BAIT_OF` (owner to check, as for every role) |

## Phase 2

| Mechanic | Step | MT | OT | Source |
|---|---|---|---|---|
| Great Wall of Fire (first time) | Both line busters (BossMod `Firewall`) | Invuln: north, then 45 degrees clockwise (NE), in front on each line, alone | Waits in front of the boss (NW, max melee), off both lines and fire trails | Owner (2026-12-04) |
| Orbital Omen | All four steps | The same dodge as everyone; the setup reminds the MT to keep the boss facing north | The same dodge | Hector 7:55 to 8:34 ("Main tank, keep the boss facing perfectly north"); owner (2026-11-29) |
| Meteorain: first set | Line Stack (a wild charge) | In front of the NW Line Stack, under the boss, farther out than the melee who bait | the same | wtfdig ("Stand in front of NW line stack"); Hector 9:30 ("our tanks are in front"); decisions; arena `FIRST_STACK_TANKS` |
| Meteorain: second set | Tank tether | The tether to the northern rock (NE) | The tether to the southern rock (SW) | wtfdig ("Take NE tank tether", "Take SW tank tether"); Hector 10:12 ("main tank should always pick up the tether tethered to the northern meteor"). Owner (2026-11-29): anywhere on the tether's line. Owner (2026-12-04): from any portal, even across the arena; the shown spot is the middle of the line's clear stretch, clear of the party, the rocks and the boss |
| Meteorain: third set | Tank tether | The tether to the NW rock | The tether to the SW rock | wtfdig; Hector 11:10; owner, as above |
| Meteorain: before the last set | Wait | In max melee, east of the boss | In max melee, south of the boss | Owner (2026-12-05, issue 322); Hector 11:32 draws the tanks there (owner to check); arena `LAST_TETHER_WAIT` |
| Meteorain: last set | Tank tether, then hide | The tether to the northern rock (NE), then SW behind the row of rocks | The southern rock (SW), then hide | Hector 11:35 ("Main tank always takes the tether tethered to the northern meteor"); wtfdig ("Run SW after to hide") |

## Phase 3 (Arena Split)

Tanks go north with the ranged: MT in the NW tower with R1, OT in the NE tower with R2 (wtfdig:
"Hector has Tank/Ranged North"). Every round follows the same rules as every role.

| Mechanic | Step | MT | OT | Source |
|---|---|---|---|---|
| Lineup | Before Flatliner, lineup | West side, a little north; west platform, north end | East side; east platform, north end | wtfdig; Hector 12:05; arena |
| First Towers | Tower | NW tower, with R1 | NE tower, with R2 | wtfdig, Hector; arena `firstTower` |
| Fire Breath, puddles, lineup, second towers, Massive Meteor, Arcadion Avalanche | All steps | The same rules as every role | the same | wtfdig, Hector |

## Phase 4

| Mechanic | Step | MT | OT | Source |
|---|---|---|---|---|
| Great Wall of Fire (second time) | First line buster (BossMod `Firewall`, a wild charge) | North of the boss, in front on the line | North, behind MT on the line | Owner (2026-11-29), the layout `busterPieces` already drew; no invuln (owner, 2026-12-04) |
| | Second line buster | 45 degrees clockwise (NE), behind OT | NE, in front | the same; out of the first fire trail |
| Ecliptic Stampede | Start | Under the boss, with the melee | the same | wtfdig ("Stack middle under boss") |
| | Towers | The first tank tower clockwise from A | The first counterclockwise | wtfdig ("Take CW solo tower from A", "Take CCW solo tower from A"); decisions |
| | Tether | Opposite your portal, then clockwise to the corner | the same | wtfdig ("Take tether opposite + CW"); mini-guide 2:15 |
| Two-way Fireball | Line Stack | Your tether corner's side (east or west), farther out | the same | wtfdig ("Join line stack on East or West"); arena |
| Four-way Fireball | Pair Stack | Your corner's intercardinal, farther out | the same | wtfdig ("Join line stack on intercard"); mini-guide 2:25 |
| Heartbreak Kick: party soaks | All three sets | In the tower, with the party | the same | decisions |
| Heartbreak Kick: tanks invuln | All three sets | In the tower, with an invuln | the same | decisions; owner (2026-11-29): "it depends: tanks decide how they want to handle it" |

## The owner's answers (2026-11-29)

1. Meteorain tank tethers: a tank takes its tether anywhere on the tether's line, from the portal to
   the rock.
2. Orbital Omen: the MT does the same dodge as everyone. A setup line reminds the MT to keep the
   boss facing north.
3. Heartbreak Kick, "Tanks invuln": the tanks decide how they handle it. The drill asks a tank to
   stand in the tower, and says that the two tanks decide who takes each set.
4. Great Wall of Fire: a tank drill, with the layout the site already drew: the first hit north,
   MT in front and OT behind; the second 45 degrees clockwise, OT in front and MT behind.
5. Heartbreak Kick (owner, later the same day): one tank soaks each set, the other waits out of
   the tower. The drill's example order is MT, OT, MT.
6. Great Wall of Fire: after the second hit, step off its line before the fire trail.
7. Great Wall of Fire (owner, 2026-12-04): the first time, the MT invulns both hits (the invuln
   lasts long enough) and the OT waits off the lines. The second time is never invulned, so the
   invuln is back for Heartbreak Kick: the tanks share each hit, as in item 4.
