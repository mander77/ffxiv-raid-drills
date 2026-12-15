# M11S decisions and fight facts

This file holds what the owner decided for M11S (The Tyrant, Savage) only. The decisions for the
whole app are in `docs/decisions.md`. Read both before you change a mechanic, a position or a
strat of this fight. Dates are in 2026. When the owner changes a decision, update this file in
the same commit.

## M11S's own files (from "More than one fight")

- December 6 (issue #348): the Learn cards, 1,190 lines in one file, are split by area into
  `cards/learn/<area>.ts`, one file per mechanic folder and `others.ts`. Each exports its
  mechanics as `LearnGroup`s (a chip's name and its cards), and `cards/learn/index.ts` builds
  `LEARN_CARDS` (sorted by `order`) and `LEARN_GROUPS` from them, so a new card is added in one
  place. Moves only: every card's text, id, order and chip are the same.
- December 6 (issue #347): each strat text is written once. The Raw Steel axe spread spots and
  the Dance pair spots are in `spots.ts` (`AXE_SPREAD_SPOT`, `DANCE_PAIR_SPOT`); a card's
  incorrect answers read the other light party's spot. The Ecliptic tower cards read
  `ECL_TOWER_WAY`, and the Flatliner lineup card builds its answers from `firstTower`. The
  owner picked one wording for each rule that had drifted: the first Great Wall of Fire uses
  the rule's wording (`WALL_INVULN_RULE`) in the timeline too; the second starts "No invuln:
  keep it for Heartbreak Kick."; a far first weapon is "If the first weapon is far: use Sprint
  or a movement ability." with no Expedient; and the ending is "The second Void Stardust is
  always the opposite of the first." All are in `rules.ts`.

## M11S on the standard attacks (issue #110)

- M11S on the library (the second pull request): `m11s/attacks.ts` makes `ATTACK =
  standardAttacks(BOSSMOD_ARENA_HALF)` and names M11S's attacks on it (`spreadHit`, `towerHit`,
  `lineStack`, `proteanCone`, `fireAndFury`, `gust`...), each at its BossMod size
  in yalms. The old helpers in arena units (`aoe`, `donut`, `cleave`, `lineTo`) are gone. Sizes
  that answer zones and geometry also use stay in arena units (`SPREAD_R`, `TOWER_R`, `PUDDLE_R`,
  `SCYTHE_SAFE`, `SWORD_HALF`, `RAW_STACK_HALF`). The made-up attacks of the Learn pictures
  (`FAKE`) are now in yalms too.
- Checked as the move in #93 was: every Learn picture (both roles), every drill with 40 pattern
  codes (both roles, played through with correct clicks), 15 full fights per role and both
  busters were written to JSON before and after, and compared. Only the far ends of lines and
  cones changed: cones and lines now end at BossMod's range (60 yalms), where some ended at a
  length the app had picked (80 or 150 units), and the sword's arms at its range (40 yalms) in
  place of 150 units. A check that cuts each changed line to the arena found all 2,572 the same
  inside it, and every cone keeps its edges. No size, zone, answer or step changed.
- The Arena Split towers (the split and Arcadion Avalanche) show their soak count, 2 dots, from
  the drills' own `soak` (owner's choice).
- Ecliptic Stampede towers (November 24, from BossMod's `ImpactKiss` component and Hector's
  "Fixed Stampede - M11S Mini-Guide", https://www.youtube.com/watch?v=p8cL88OKEWE, 0:24 to
  1:20): four towers, two tank towers (Cosmic Kiss, 1 soaker) and two two-player towers
  (Weighty Impact, 2 soakers). Which spots are which changes from pull to pull.
  - Tanks: MT the first tank tower clockwise from A, OT the first counterclockwise.
  - Two-player towers: M1 clockwise, M2 counterclockwise, each with one healer or ranged. The
    two players with puddles soak no tower; of the others, the first in H1 > H2 > R1 > R2 goes
    clockwise. The melee stands on the edge nearest the boss, the healer or ranged dead center.
  - A tank tower shows a tank's "T" mark on its ring in place of a dot (owner's choice,
    `tank` on the tower overlay); a two-player tower shows 2 dots.
  - The Learn card `k-ecl-prio` was wrong (it put H1, H2, R1 and R2 in four towers clockwise)
    and now follows the video (owner's OK): its example has tank towers NE and SE, two-player
    towers NW and SW, and R1 and R2 with puddles.
- Heartbreak Kick (owner, 2026-12-10, issue #494): BossMod lets up to 8 soak its tower, and
  cactbot says "Get Tower" to everyone. The static does it the standard Party Finder way: the MT
  soaks the first set (5 hits) alone with an invuln, the OT the second (6 hits) alone with an
  invuln, and the whole party the third (7 hits). While a tank soaks, everyone else stays out of
  the tower: the other tank and the melee in max melee, the healers and ranged anywhere out of
  it. The tower shows 8 dots. This replaced the two old ways ("Party soaks" and "Tanks invuln")
  and their Settings pick, "Heartbreak Kick". A saved setting or an old Watch link that names
  the pick still opens: the pick is dropped (`cleanChoices` keeps only the rows a fight has).
- Ecliptic Stampede in Practice and the full fight (November 24, owner's choices): the drill
  `m-ecl-start` ("Ecliptic Stampede: Puddles") now plays the marked path. You pick your start
  spot, drop six puddles (one click each), then wait close to the boss while the others soak
  the towers and take the tethers. The fireball segment that follows is unchanged.
  - The puddle path follows Hector's M11S guide video (https://youtu.be/w1uuwzhyf5A, 19:06 to
    20:15; the owner pointed to it). North wall: start in line with B, drop four puddles walking
    west along the wall, then step in and drop two more in the gaps, walking back east. The
    south wall is the mirror: start in line with D, walk east, then two back west.
  - The two inner puddles are not fixed spots (owner's choice): any spot just inside the wall
    puddles is correct when it is clear of the corners (25 units each side of the middle), clear
    of the middle of each tower, clear of every puddle you dropped, and at most 30 units from
    your wall (`innerPuddle`). The six puddles end up as a triangle against the wall.
  - The middle of a tower (`ECL_SOAK_R`, 4 units from its center, where the healer or ranged
    soaks a two-player tower) stays out of the fire, so a puddle's center stays 16.5 units from
    a tower's center (November 25, owner's choice). A puddle may still cover a tower's edge: a
    puddle (5 yalms, BossMod's `AtomicImpactPuddle`) and a tower (4 yalms) need 22.5 units
    between their centers, and with the four wall puddles there is room for only one inner
    puddle that far from the example towers.
  - The puddle spots (`WALL_SPOTS`: the wall puddles read from the video's frames, 15 units
    apart; the inner row 13 units in, at [43.5, 18] and [56.5, 18] on the north wall, mirrored on
    the south, where the moving marker goes), the wait spots (`ECL_WAIT`) and the tower spots
    (`ECL_TOWERS`) are the app's choices, not fight data.
  - Four-way Fireball: the spot by the boss leaves out the two Line Stacks beside yours, which
    overlap near him, and the tethered player's spot leaves out the fire puddles.
  - Your puddles stay on the floor to the end of the drill (`ATOMIC_PUDDLE`, BossMod's
    `AtomicImpact` range, with no end). The drops layer is clipped to the arena, so a puddle at
    the wall does not spill past it.
  - The wait step is due at Majestic Meteowrath x4, the cactbot line where the fireball segment
    starts. The puddle steps are due at Atomic Impact 1 to 6.
- Ecliptic Stampede's start, both patterns (November 26, owner's choices, issue 170): the two
  Mammoth Meteor proximity AoEs land NW and SE, or NE and SW (cactbot's "R11S Mammoth Meteor").
  Each marked player takes the safe corner on their own side; two on one side, the one closer to
  the proximity AoE crosses (wtfdig). So a healer marked with a ranged always goes south, and a
  healer goes north only when both healers are marked and they start by a proximity AoE: H2 with
  NW and SE, H1 with NE and SW. Before, H1 could get the north wall with NW and SE, a run across
  the arena that the strat never asks for.
  - NW and SE is the video's pull: north in line with B, walk west; south in line with D, walk
    east. NE and SW is its mirror, east to west: north in line with D, walk east; south in line
    with B, walk west. No source shows that pull; the owner chose the mirror. The wait spots stay
    NW (north wall) and NE (south wall): the raidplan says ALWAYS.
  - The drill's question names who is marked with you and where the proximity AoEs land, and you
    work out your wall. Both markers show as they come (the first step's reveal). The proximity
    AoEs show from that question (a cue), at spots that are the app's choice (`METEOR_AT`).
    They go off with the first puddle (Mammoth Meteor x2 and Atomic Impact 1 come together), so
    they leave the arena once that step is answered (the owner, December 2). In the drills with
    no puddles they leave once the step under the boss is answered.
  - The full fight: a new pick, "Ecliptic proximity AoEs". Every start (where the AoEs land, and who is
    marked with you) is as likely, so you have puddles half the time and the north wall one time
    in twelve. A north wall pick wins over a proximity AoE pick that cannot give it.
- Ecliptic Stampede with no puddles (November 24, the owner asked for it to follow Hector's Fixed
  Stampede mini-guide, https://www.youtube.com/watch?v=p8cL88OKEWE, read in a browser, 1:20 to
  2:45): the Settings pick "Your Ecliptic puddles" has a third value, "No puddles", and the drills
  `m-ecl-two` and `m-ecl-four` a third variant, `none` (the towers and tether are `m-ecl-towers`). In a random fight you have
  puddles half the time (two of the four healers and ranged are marked).
  - The steps: your start spot; under the boss (due at Atomic Impact 1); dead center of your
    two-player tower (due at Cosmic Kiss 4); your tether's corner (due at Majestic Meteowrath x4).
  - The towers stand on the intercards (as in the frames). Which two are tank towers, and which
    other healer or ranged is in the middle with you, are random. H1 takes the first two-player
    tower clockwise from A; H2 too when H1 is marked, else the first counterclockwise.
  - The portals are at the middle of each wall. Your tether ends in the corner opposite your
    portal, then clockwise: a north portal sends you SW, east NW, south NE, west SE. Which portal
    is yours is random.
  - Two-way Fireball: a tether in a west corner joins the west Line Stack, an east corner the
    east one. Four-way: stay on your corner's intercard, behind the player by the boss.
  - Two-way Fireball follows BossMod (owner, December 13): each line is aimed at the melee who
    baits it (UntelegraphedBait), so M1 and M2 stand on the east-west line, on his hitbox.
    Before this they stood 4 units north of it, which an aimed line would tilt away from.
  - Two-way Fireball, how far out (owner, November 25, after a fight review): the melee bait each
    Line Stack under the boss. A marked player stands just outside his hitbox, 13.5 to 20 units out
    (best 16), and a tethered player behind them, 18 to 34 (best 20), so nobody else baits the line
    (`TWO_WAY_MARKED`, `TWO_WAY_TETHERED`). The mini-guide at 2:44 shows about 11.5, 16 and 20; the
    raidplan says "Baits ON the hitbox, non-baits OUTSIDE the hitbox". Before this, any spot from 10
    to 34 counted, inside the hitbox too.
  - The marked players show at their walls: a ranged north and a healer south (Hector's guide);
    two ranged, R2 north and R1 south (the mini-guide's example).
  - The app's choices, not fight data: the portal spots, the corner boxes (15 units), the tower
    spot (4 units from its center) and the Four-way spot (24 units out). Owner to check.
  - Not in the drill: the small puddles the middle group dodges while the marked players drop
    theirs.
- Ecliptic towers and tethers (November 26, owner's choices, issue 171):
  - The no-puddle path is its own drill, `m-ecl-towers` ("Ecliptic Stampede: Towers and
    Tether"), linked from the Cheat Sheet's "Ecliptic Towers". `m-ecl-start` keeps only the two
    walls. In the full fight, the stretch takes the drill that fits your pick.
  - The marked player's wait spot moved in, to 5 units NW or NE of the middle (r 3.5). With the
    app's portal and corner spots, the four Majestic Meteowrath lines (BossMod, 10 yalms wide)
    leave only about 8 units around the middle clear. The old spot, (43,43) r 5.5, was mostly in
    the north or east portal's line. The Four-way Fireball bait keeps the old spot.
  - All four tether lines go off on the arena: at the wait step, and at the tether step, where
    the other three must miss you. The towers go off too (Cosmic Kiss and Weighty Impact), as the
    sixth puddle drops and at the tower step.
  - Your tether shows from the tether step and follows you to the corner (`Scene.tether.from`).
    No source gives its stretch distance, so it never shows as stretched (`fixed`).
  - The Learn cards draw the tether from a portal: "the wall opposite your portal", not your tower.
- Arcadion Avalanche: the boss's turn is a bright blue arrow on a dark outline (`turn` overlay),
  not white dashes, so it shows on the dark floor between the platforms and on the sand (owner).
- Heartbreak Kick in Practice and the full fight (owner, 2026-12-10): the drill `m-hb` has one
  step for each of the three sets, due at its first hit, in Practice and in the full fight. The
  full fight no longer asks again at a set's last hit. Each player still holds their spot until
  the set's last hit, and the next set shows only then; the tower stays until hit 7
  (`FightSeg.lastHits`). Each hit flashes only the tower, not the whole floor. The full fight
  still makes one random roll where the pick was, so every fight code keeps its pattern.
- Tank busters in the full fight (owner, 2026-11-29): a buster's hit draws no player marks, since the
  arena shows every player. Great Wall of Fire draws its line and a target circle on each tank in it;
  Foregone Fatality a target circle on each tank. Both sit on the tanks' marks at the hit's time.
  Raw Steel draws nothing extra: its drill draws its buster and cleaves.
- Great Wall of Fire for the players who are not tanks (owner, 2026-11-29): the full fight moves
  MT and OT along the wall spots too (`Fight.crowd`), so the line hits them. Nothing is asked.
- Heartbreak Kick's Learn picture (`k-hb`): the tower is under the boss, in the middle, as in
  BossMod and the drill. It shows the first set: the MT in the tower, and your green area from
  the drill's first step.

## Ideas the owner rejected or declined for M11S

Do not propose these again unless the owner brings them up. The ideas for every fight are in
`docs/decisions.md`.

- For weapon order picks: a drop-down, number buttons and a separate "This order" button. The
  control is Random or Set order, with cards you drag.
- Tilt bars to show which weapon goes first in the second set.

## M11S on the screens

- A rule that a drill and a Learn card both show is written once, in `src/data/fights/m11s/rules.ts`.
  A role's spot that a drill, a Learn card and the timeline all name is written once, in
  `src/data/fights/m11s/spots.ts`. Where two copies had drifted apart, the owner picked one wording
  (issue #258): the Learn card's for the melee and ranged meteor drops, Tornado, Arcadion Avalanche,
  Triple Tyrannhilation, Massive Meteor and Heartbreak Kick's tank line; the scythe rule with the tank
  spots (MT NW, OT NE) for every role; and H2's meteor spot "in a row with the first SW rock, about
  halfway to the edge" in the timeline too.
- Issue #470 found more drifted copies in Ecliptic Stampede. The owner picked (2026-12-10): the
  tether in one line, "Tether: go to the wall opposite your portal, then clockwise to the corner."
  The healer and ranged towers: "Two-player tower: first in H1 > H2 > R1 > R2 goes clockwise from
  A." The tower lines of `rules.ts` for the tanks and melee in the drills too, with the melee drill's
  own "on its edge by the boss". The Learn card's melee wait: "Melee: wait under the boss. M1 SW,
  M2 SE." The Dance pairs, the Void Look Ahead line and the Orbital Omen lines were exact copies,
  so they moved to `rules.ts` as they were.

### Timeline: M11S

- When the next raidwide is the same one again (Crown of Arcadia comes five times), the answer says
  "Crown of Arcadia again".

### Practice: the kinds of M11S's mechanics

From "Each Practice mechanic has a kind" in `docs/decisions.md`:

- A tank sees a tank's own kind where its move is not the others' (owner, December 8, issue #433):
  Raw Steel Trophy: Axe is a Shared Tank Buster (the others spread), Raw Steel Trophy: Scythe a
  Tank Buster (the tank takes its own cone; the others role stack), Meteorain's Second, Third and
  Last Set a Tank Buster (the tank takes a Foregone Fatality tether), and Ecliptic Stampede: Towers
  and Tether a Tank Tower soaked by 1 (the others soak two-player towers). Meteorain's First Set
  stays Bait and Wild Charge for a tank, as for everyone.
- Meteorain's sets keep both kinds, Bait and Wild Charge, for healers, melee and ranged, though
  each job type does only one of them in a set (owner, December 8): Practice must not give away
  the correct move, so the icon does not say whether you bait.

- Assault Evolved and Ultimate Trophy Weapons show every way a weapon can end, as three kinds side
  by side (owner's choice): the axe is a party stack, the scythe proteans (clock spots), the sword
  a light party stack, fanned like a hand of cards in the list (owner's choice). Orbital Omen is a dodge sequence, and Dodge is no longer a kind (owner's
  choice: it is not a mechanic of its own). The party stack, with no number, has lucide's Shrink,
  the inverse of spread, since it needs no room in the middle (owner's choice).
- Void Stardust and Ecliptic Stampede: start are puddle drop sequences (owner's choice). Saved for
  later keeps its icon and its kind, though no drill uses it now.
- Assault Evolved and the six Ultimate Trophy Weapons are a dodge sequence (owner's name): the
  boss goes through the weapons in order. Look ahead is only for a mechanic with a
  look-ahead step, as the site uses the words.
- Arena Split: line up is a knockback to your platform. Arena Split's first towers are knockback
  towers: you soak them, and they knock you back. Tower stays for a plain tower, a common
  mechanic in other fights.

### The run: M11S

- A weapon question waits for the tell, the boss's turn, plus 1 second. Until then the HUD says
  "Watch the boss: the arrow on his ring turns to the first weapon." A click before then does not
  answer.

### Watch the Correct Moves: M11S

- The first weapon of Void Stardust is answered 4 seconds early and shows as "Look ahead"
  until its due time, so you have time to see it.

## Fight facts and strat corrections

These come from the owner, the owner's static and the sources below. When a guide disagrees, the
static wins.

### Melee spots (issue #225)

- `notes/m11s/melee-spots.md` lists M1's and M2's spot at every step, each with its source:
  wtfdig, Hector's videos, these decisions, or the party spots already on the arena.
- Heartbreak Kick, while a tank soaks (owner, 2026-11-28): a melee's correct area is all of max
  melee. The tower (4 yalms) is inside the boss's hitbox (5 yalms), so all of it is out of the
  tower.
- Melee uptime (owner, 2026-11-28): no rule of the app's own. The melee answers follow wtfdig
  and the guides, which already keep the melee in max melee where they can.
- Arena Split, round 1, a tower pair with no tethers (owner, 2026-11-28): when you and your tower
  mate (H1 and M1, or H2 and M2) both have no tether, the knockback sends you both to the same end,
  and one of you walks to the other end. No source fixes who: Hector's video (13:41) says "adjust
  to each other", and the Toxic Friends Arena Split raidplan (slide 3) says "use body language".
  So each try rolls who walks, the setup says it, and both roles learn both ways (`firstRound`).
- Arena Split, the other players' tethers (issue 308): every tethered player shows their tether,
  in the towers and the rounds, in the full fight and Practice (`Scene.tethers.party`). They are drawn
  thinner and lighter than yours, so yours reads first (the owner). Who is tethered
  and their portal come from the round's plan: a tether ends on the platform across from its
  portal, at the end away from it (`partyPortals`). The towers now draw all four portals, as the
  rounds do. On the fight clock every tether goes at Majestic Meteowrath's hit (cactbot), the
  round's last step (`Scene.tethers.resolveStep`). Practice keeps them on the answer, as it did with the
  tethers it drew there before. The Learn pictures of the towers and the rounds show them too, on
  the answer picture with the other players (`Picture.tethers.party`), from the same scene as the
  players; the towers pictures now show all four portals.
- Arena Split, a tether stretches across (owner, 2026-12-03, issue 326): a portal in the south
  half means a spot at the north end, and the other way round. A spot at the portal's own end is
  incorrect, even where the tether would be long enough. The site already put every tether there
  (your end is away from your portal, `partyPortals` for the others), so no spot moved. The
  answers now say it ("Stretch it across: south portal, north end."), and a click at the portal's
  end says so too. `test/data/fights/m11s/arenaSplit.test.ts` checks every round, in Practice and
  the full fight, for you and every other tethered player.
- Meteorain, a tether a tank takes (issue 316): each Fatality tether runs from its portal to its
  rock until its tank stands on its line, then to the tank, and follows them (`Scene.tethers.take`,
  `takeTetherEnd`). No source gives when a tank takes it (cactbot has only "--tethers--" and
  Foregone Fatality; BossMod's ForegoneFatality only counts casts), so the arena uses the game's
  rule: a tether goes to whoever stands in it. "On its line" is `TETHER_HALF` each side, the same
  width a tank's correct answer has. While a tank's step is asked, the other tank has not moved,
  so both tethers run to their rocks and the answer does not show. On the fight clock the tethers
  go at the hit of `Scene.tethers.resolveStep` (the tank's step, and the Last Line Stack's first step).
  For the other roles the Second and Third Sets have no step due at that hit, so their segments
  give the tethers cactbot's times (`FightSeg.tethers`, issue 323): from "--tethers--" until
  Foregone Fatality. The Last Line Stack has no "--tethers--" line: its tethers show as the NW
  rock explodes, for every role (issue 322), and go at the third Foregone Fatality. A tank
  who takes a tether leaves for it only once it shows (`partyRoute.ts`), so the tethers first run
  to their rocks and the tanks walk in.
- Meteorain tank tethers (owner, 2026-12-04): the MT always takes the tether to the northern rock
  and the OT the southern one, wherever the portals are, even when the tethers cross and a tank
  runs across the arena. No source limits where the portals spawn: Hector says "two portals on
  random cardinals", and BossMod's ForegoneFatality sorts the two rocks north to south and gives
  the MT the northern one's portal, wherever it is. Icy Veins' split by portal (T1 north and east,
  T2 south and west) is not the static's strat. Each tank stands in the middle of the longest clear
  stretch of their tether (`tetherSpot`): clear of the set's Line Stack, its meteors, the rocks that
  explode then, 6 units from the other rocks, and out from under the boss. A tank's correct area is
  every clear stretch of the line. The owner rejected a stand 70% of the way to the rock (it put
  the tanks next to the rocks and the party). Practice keeps them on the answer only while no next question is asked, so they never reach
  Triple Tyrannhilation (issue 279). The tank's Learn picture is built under the picture's own
  seed, so you and the other tank stand on the tethers it draws.
- Meteorain, the melee's bait step (issue 331): on the fight clock, a melee's First Set starts
  when the Meteorain cast bar starts (`castStart`, 4:47.1), not when the cast goes off (4:52.1).
  The step "Where do you go?" is due at "--Meteor Markers 1--" (4:53.2), so it now shows for 6.1
  seconds, not 1.1. The other roles still start at 4:52.1: their scene draws the melee's meteor
  markers from its start, and the markers come only at 4:53.2.
- Meteorain, the bait card (owner, 2026-12-04, issue 331): Learn has one card per job type for where
  you go to get the meteor marker ("k-meteor-bait"). The melee, healers and ranged go under the
  boss in their own set; the ranged keep out of the NE rock's explosion. A tank's card asks
  whether a tank takes one: no, they stand in front for the first Line Stack. In the pictures the
  two baiters stand on either side of the boss's middle (light party 1 west, light party 2 east;
  the ranged south), the app's choice so the marks do not cover each other.
- The meteor marker's look (owner, 2026-12-04): a comet on the top right corner of the player's
  mark, the way an order number sits on the edge of its circle. Its tail is long, narrows to a
  point and has a dark outline, so it reads as a comet at phone size. Before, it floated above the
  mark and looked apart from its player. The owner rejected a smaller meteor with a short pale
  flame: it looked like an orange dot.
- Meteorain rocks (owner, 2026-11-28): every correct melee drop keeps 6 yalms (`ROCK_GAP`) from
  every correct healer drop. The melee drop within 5 units (M1) or 2.5 units (M2) of their rock
  spots, and the healers' areas keep `ROCK_GAP` from all of those spots. A melee baits the first
  meteors within 7 units of the boss's middle, closer than the tanks in front (9 units).
- Meteorain's first three drills are "First Set", "Second Set" and "Third Set": each is a meteor
  bait for one job type (melee, then healers, then ranged) and a Line Stack for the rest.
- Ecliptic Stampede for a melee (owner, 2026-11-28): a melee never gets puddles or a tether, so
  Practice hides "Ecliptic Stampede: Puddles" for M1 and M2 (`Drill.jobTypes`, `drillFor`).
  "Towers and Tether" plays the melee's path: under the boss with the tanks, the edge of a
  two-player tower (M1 the first clockwise from A, M2 the first counterclockwise), then wait by
  the boss, M1 SW and M2 SE. The fireballs: M1 baits west (Two-way) or SW (Four-way), M2 east or
  SE, under the boss (wtfdig).
- Ecliptic melee edge spot (owner, 2026-12-07, issue #378): 6.5 units in from the middle of a
  two-player tower (`towerEdge`), in the drill, the full fight and the Learn pictures. At 6 units
  the melee's mark touched the mark of the player dead center. The melee's correct area stays
  inside the tower. The `k-ecl-center` card draws its tower at the real tower spot
  (`ECL_TOWER_AT`), not 2 units off.
- Ecliptic tethers (owner, 2026-12-02): the tanks and the two unmarked healers or ranged take the
  four tethers, as wtfdig ("Take tether opposite + CW") and Hector's mini-guide (1:01: a tether
  locks on to the player nearest the middle of its tower) say. Do not propose moving the tanks
  out of the corners again.
- A Meteorain tether goes to any player who stands in its path early (owner, 2026-12-03). So
  when the OT starts the second set in front, in the path of their own tether (one pattern out
  of four), the site draws it on the OT from the start. That is the game, not a leak of the
  answer. Other players also stand in a tether's path in some patterns (the other tank in front,
  a healer under the boss for the markers, H1 by the NW rock or in the NW stack). The site draws
  a tether only to its own tank, and keeps those spots (owner, 2026-12-03: "Leave as is").

### Ranged spots (issue #226)

- `notes/m11s/ranged-spots.md` lists R1's and R2's spot at every step, each with its source:
  wtfdig, Hector's videos, these decisions, or the party spots already on the arena. Every spot
  has a source.
- Meteorain, the ranged's meteors (the third set): bait under the boss, then R1 drops far SW at
  the end of the SW row, R2 NE in max melee (wtfdig). The broken NE rock explodes (BossMod
  ExplosionComet, 8 yalms) 0.9 seconds after the markers, and it reaches the boss's middle, so
  the bait area is his hitbox less that blast, and the step is due when the rock explodes. R1
  drops within 5 units of the SW row's end, R2 within 4 units of the NE rock spot, in max melee
  (the radii are the app's choice).
- Meteorain rocks for the ranged (owner, 2026-11-29): every correct R1 drop keeps 6 yalms
  (`ROCK_GAP`) from every correct H2 drop too. H2's area leaves out the part within
  `ROCK_GAP` of anywhere R1 may drop.
- Arena Split: the ranged go north with the tanks, R1 in the NW tower with MT, R2 in the NE
  tower with OT (wtfdig: "Hector has Tank/Ranged North"). `firstTowerEnd` used to say "south"
  for everyone; it now follows the role.
- Ecliptic Stampede: a ranged plays the healers' drills. Not marked, the first of the two in the
  middle in H1 > H2 > R1 > R2 goes clockwise from A. The drill used to send R1 clockwise with H2
  in the middle; R1 now goes counterclockwise then.
- Heartbreak Kick, while a tank soaks: a ranged's correct area is anywhere out of the tower, as
  a healer's.
- Comet (Void Stardust): the healers and ranged take open gaps in the order H1, H2, R1, R2, each
  in the first gap nobody before them took, so no two share a spot when a gap is off the arena
  (the boss on a weapon spot). Before this, H1 and H2 could be drawn on one spot.
- Comet (Void Stardust), December 10 (issue #485): each healer and ranged spot is a spread
  (`SPREAD_R`) away from every other player, not only from the tanks and melee. Before, a player
  who fell back from a gap off the arena kept only 5 units (`MARK_APART`) from the others. In
  every pattern of the second Void Stardust, R2 stood inside another player's spread. Now R2
  moves on to the nearest open spot a spread away. H1, H2 and R1 keep their spots, and the first
  Void Stardust does not change. Every pattern has room for a full spread. The search is the
  engine's `spreadSpots` now, and both Comet steps and Raw Steel's axe mark their spread
  (`Step.spread`), so the safety test checks them (the engine rule is in `docs/decisions.md`).
  Comet is not a free-for-all: any open spot away from the tanks and melee stays correct (owner,
  2026-12-10). R2's run from the last puddle is up to 24 yalms in some wall patterns.

### Tank spots (issue #224)

- `notes/m11s/tank-spots.md` lists MT's and OT's spot at every step, each with its source.
- Meteorain tank tethers (owner, 2026-11-29): a tank takes its tether anywhere on its line, from
  the portal to the rock. MT the tether to the northern rock, OT the southern one (Hector).
- Orbital Omen (owner, 2026-11-29): the MT does the party's dodge; a setup line reminds the MT to
  keep the boss facing north (Hector).
- The pull (owner, 2026-12-14, issue #579): the boss faces the MT, north (`pullFacing` in
  `index.ts`), and keeps that facing until the first mechanic gives him one.
- Heartbreak Kick (owner, 2026-12-10): the tank who does not soak a set waits out of the tower in
  max melee. The tank in the tower stands just south of the boss's middle, and the others wait on
  their rest spots (the app's choice: no source shows where).
- Ecliptic tank tower (owner, 2026-11-29): a tank may stand anywhere in its tank tower, out of the
  fire puddles. Nobody shares it, so its tether goes to the tank.
- Great Wall of Fire (owner, 2026-11-29): a tank drill. The first line buster goes north, MT in
  front and OT behind on the line; the second 45 degrees clockwise, OT in front and MT behind.
  Then a third step (owner, 2026-11-29): off the second line, back to his front, before its fire
  trail goes off (cactbot "Explosion 2").
- Great Wall of Fire, the boss's facing (owner, 2026-12-10, issue #488): he follows the MT. He
  faces the MT's spot of the next step: north for the first line, 45 degrees clockwise once it
  hits, then the MT's spot off the line once the second hits. It is read from the tank spots
  (`WALL_TANKS`, `WALL_INVULN_TANKS`), in the drills and on the clock, for every role. The fire
  trails stay on their lines.
- Great Wall of Fire, invuln (owner, 2026-12-04): the first time, the MT invulns both hits (the
  invuln lasts long enough) and stands in front on each line; the OT waits in front of the boss,
  off both lines (NW, max melee). The second time is never invulned, so the invuln is back for
  Heartbreak Kick: the MT invulns the first set, the OT the second. Practice has two drills: "Great Wall of Fire:
  Invuln" (`m-gwof-invuln`, Phase 2) and "Great Wall of Fire: Shared" (`m-gwof`, Phase 4; the old
  id keeps a player's progress). The OT's invuln drill has one step, due as the last fire trail
  goes off; the first time, the full fight draws a target circle only on the MT.
- Great Wall of Fire is a Wild Charge, not a tank buster (owner, 2026-12-12): BossMod builds it
  on `GenericWildCharge`, so both drills' kind is Wild Charge, and every text says "Wild
  Charge". The tanks still take it: the front tank takes the most damage.
- Raw Steel scythe, tank areas: 8 units around each tank spot (the app's choice), so wtfdig's
  spots count; the circle stays clear of the other tank's cone and the party's.
- Meteorain, a tank's last tether (owner, 2026-11-29): cactbot has no line for it. For a tank it
  shows as the NW rock explodes (cactbot "Explosion", 5:24). Until 2026-12-05 the tank waited on
  its third tether until then; see the next entry.
- Meteorain, where a tank waits for the last tether (owner, 2026-12-05, issue 322): a tank leaves
  its third tether as it hits (Foregone Fatality, 5:19.3) and waits in max melee, the MT east of
  the boss and the OT south (`LAST_TETHER_WAIT`), then takes the last tether once it shows.
  Before, a tank waited on its third tether until 5:24 and walked from there: with a third portal
  N and a last portal S, or E then W, the OT reached the last tether after it hit (5:29.3). From
  the wait spots every pair of portals is in reach, at 5:27.8 at the latest. The spots are 16
  units from the boss's middle (the app's choice): in max melee, clear of the NW rock's
  explosion, of the last Line Stack and of every last tether's path (at the edge of max melee,
  south is in the path of the tether from the east portal). Hector's video draws the tanks there
  at 11:32 (owner to check). The owner preferred this to standing on the third tether nearer the
  boss. Practice's last drill starts both tanks there; the full fight moves them there once
  their third tether is done (`FightSeg.pre` for you, `FightSeg.partyPre` for the others). The
  Learn card, the Timeline and the Cheat Sheet say it in one rule line (`LAST_TETHER_RULE`). For
  the other roles the last tethers now show at the same time as for the tanks (5:24, not 5:21.4)
  and go at their hit (5:29.3, not with the Line Stack at 5:30.2), so everyone sees the tanks
  wait, then walk in.

### Raw Steel Trophy (he holds the weapon)

- Scythe: three cleaves. One cone on each tank, and one cone behind him that the rest of the party
  shares. Tanks spread, and the party stacks south behind him.
- Axe: the reverse. A shared tank buster, and six spread hits. Tanks stack, and the party spreads.
- The held weapon is drawn on top of the boss's dot, with its name under the dot.
- Learn asks both second weapons (issue #156, the owner's answer, November 27): `k-raw-second`
  (the first was an axe) and `k-raw-second-axe` (the first was a scythe).

### Assault Evolved (he jumps to the weapons)

- First set (0:48): the three weapons spawn at once. The tell is his facing. At the start of the
  6-second cast, he turns to the first weapon. Then he goes clockwise.
  Its first step is a facing step (`Step.facing`): until you answer it, the marks over his arrow
  fade, in Practice the two tanks at rest in front of him (issue #420, owner's choice).
- Second set (1:33, during the first Void Stardust): the first weapon is the one with its flat side
  square to him. Then clockwise.
- Both sets: each weapon faces where he jumps from (cactbot's "R11S Trophy Weapons" trigger reads
  the order this way, and it runs for both sets). The first set's weapons used to lie across the
  line to the middle, so all three looked square to him (issue #127; the owner chose to turn them).
  He never jumps straight across the middle: a weapon reached that way would face the middle too,
  as square as the first.
- Both sets, the layout (issue #153, the owner's answer, November 26): the three weapons stand in
  a triangle, as in Hector's video ("triangle format"; his frames show NW, NE and S). Two are 90°
  apart and the third is across from the gap between them, so the gaps are 90°, 135° and 135°.
  Never two straight across (N, E, S is out), so a later weapon is always at least 22.5° off
  square. No pinned source names the layouts: cactbot calls a weapon by one of 8 directions, and
  BossMod reads the weapons' spots from the game. This replaced "any three spots at least 90°
  apart, with a weapon moved 45° back where he would jump across"; pattern codes made before it
  build other weapons.
- Both sets, the distance (issue #153, the owner's answer, November 26): every weapon spot is
  29 units (11.6 yalms) from the middle (`atAngle`). No source gives it: it is the app's choice,
  close to the spots in Hector's diagram (about 10 to 14 yalms).
- Trophy Weapons, the timeline (issue #153, the owner's answer, November 26): the healer line says
  "Three hits in a row, so keep healing." It said every hit adds a vulnerability; no pinned source
  says which hits give one.
- Sword: stand in the pocket behind him, on the side he jumped from. H1 takes his left, H2 his
  right, and the light party stacks on the healer. Stand a few steps in from the inner corner,
  about 2 yalms clear of each arm. The whole pocket inside the arena counts as correct.
- Scythe: proteans, so everyone takes a clock spot close around him. He always lands on the flat
  side, so you can pre-position on the weapon. H1 takes the butt (handle end), H2 the point (blade
  end). The correct area (issue #124) is near your spot, but only inside the donut's 5-yalm safe
  ring and less than 30 degrees off your clock spot, where the next player's cone starts. Before,
  a circle around the spot reached past both, so a click in the donut counted as correct.
- Axe: the whole party stacks in the middle, out of the axe hit.
- The axe's Party Stack is always on a healer (owner, 2026-11-25, issue #128). BossMod's
  `WeaponsBait` lets it land on any player, and no other source names a role, so the owner is
  the source for "a random healer".

### Void Stardust

- The ending on the arena (issue #154, the owner's answers, November 27):
  - Comet: after the answer, Practice and the full fight draw a 6-yalm spread circle (BossMod
    `CometSpread`) on you and on the four tank and melee spots.
  - Crushing Comet: a stack marker shows on a healer when the stack step is asked, and goes
    when the party stacks (cactbot `stackMarkerOn`). The healer is random, you or the other one,
    and stands with the party: on your last spot, or just north of you (`headMark` with `stepIndex` and
    `follow`). The full fight draws that healer after its other random parts.
  - Comet: when the spread step is asked, a spread marker (the target circle) shows on every
    player (cactbot head marker 008B): on the four tank and melee spots (a cue, so it stays), and
    on you, on your last spot, until you spread (`headMark` with `marker: "spread"`). In the full fight
    yours rides on your moving marker. The Learn pictures show the spread after it went off, so
    they draw no markers.
  - Before the first puddle drops, the full fight draws a puddle-sized bait circle (6 yalms) on your
    moving marker (BossMod `VoidStardustBait`, which draws it until the first `Cometite` cast).
    It is `Step.bait` on the first puddle step. Practice has no spot for you before your first
    click, so it draws none.
  - Practice `m-void`: at the first weapon step the boss faces the first weapon, as the full fight
    shows him from 1:26.7.
  - Learn has both second endings: `k-void-2` (the first was a stack) and `k-void-2-stack` (the
    first was a spread).
- Puddles: start north of the boss. Drop each one just outside the last, a small step clockwise,
  in max melee.
- A puddle (Cometite in BossMod) has a 3.0-second cast and goes off once. The drops are 2 seconds
  apart. The map fades each puddle 3 seconds after it drops.
- The third puddle goes off 2 seconds before the stack or spread (1:27.9 and 1:29.9 in the first
  Void Stardust, 1:54.2 and 1:56.2 in the second), so no puddle is on the floor then. The Comet
  spread does not keep you out of a puddle (owner, 2026-11-24, issue #102). Practice fades every
  puddle when it asks the Comet step (`puddlesOff`), and the Learn pictures of the spread draw no
  puddles. The stack step and its pictures still show the puddles, as a guide to the stack spot.
- Crushing Comet stack: one more step clockwise, just past the third puddle, where a fourth
  puddle would go. The same for both Void Stardusts. It is clear of the third puddle by its place.
- After the stack step is answered, Practice and the full fight draw Crushing Comet (BossMod's
  CrushingCometStack, "range 6 circle") where the party stacked: your click when it was correct,
  else the correct spot (`Step.revealOnSpot`). The spot follows your own puddles, so a fixed `reveal`
  cannot draw it.
- Crushing Comet's Party Stack is always on a healer (owner, 2026-11-25, issue #128). cactbot
  (`stackMarkerOn`), BossMod (`CastStackSpread`) and wtfdig name no role, so the owner is the
  source. The Learn card `k-void-target` keeps "A random DPS" as an incorrect answer.
- Every puddle and the stack stay in the boss's max melee range (owner, 2026-11-23).
- Comet spread: healers and ranged take any open spot. Tanks and melee each take a fixed spot:
  MT NW, OT NE, M1 SW, M2 SE. The map shows the open ground as four slices, one for each side
  of the boss between the fixed spots, out to the arena edge.
- The stack and the spread do not move toward the first weapon of the second set (owner,
  2026-11-23: an earlier rule did). For a long run, use Sprint or a movement ability (the
  owner, 2026-12-06: the site no longer names Expedient, since not every party has a scholar).
- The second Void Stardust: the boss stays on the third weapon. The group starts at his butt,
  directly behind him, and goes clockwise around him.
- Between mechanics, the full fight keeps the boss where the last mechanic left him until cactbot's
  next "--middle--" line (issue #153). Before, he went to the middle 3 seconds after the last
  hit. This changes two gaps: after the first Assault Evolved (on the third weapon until 1:07.7)
  and after the second Void Stardust (until 2:10.4). Every other mechanic ends in the middle.
- The second Comet spread turns the fixed spots with the boss (owner, 2026-11-25, issue #125):
  his front is relative north, so MT is front left, OT front right, M1 back left, M2 back
  right. In the first one he counts as facing north. A turned spot that reaches past the wall
  (a fraction of a unit) stays on the edge.
- Every tab teaches the second Void Stardust's start spot (issue #125): the timeline card, the
  Learn card `k-void-2-start`, the Practice drill `m-void-2` (owner's choice over a link to
  the full fight) and the Cheat Sheet. The drill builds a random second weapon set and starts where
  it leaves the boss. The Learn pictures put him on the NE weapon, facing east (he jumped from
  NW), where the puddles' numbers stay clear of the waymarks.

### Later mechanics

- One and Only and Ultimate Trophy Weapons, the timeline (issue #160, the owner's answer, November
  26): One and Only is a "Heavy raidwide.", with no damage type: BossMod gives none, cactbot
  calls it a big AoE, and Hector says only to mitigate it. Ultimate Trophy Weapons no longer says
  a dead player must be up by the third weapon: no source gives a raise deadline.
- Dance of Domination: seven hits. The lines on the floor show just after the 7th hit.
- Dance of Domination, the lines (issue #155, the owner's answer, November 25): six lines, as
  in Hector's video (w1uuwzhyf5A, 4:06). With the open side south: one along the north edge, one
  along each of the west and east edges (12% in), one down the middle and both diagonals
  (`DANCE_LINES`). cactbot's Safe Spots trigger counts only the four straight lines; no pinned
  source gives the diagonals or how far in the edge lines are, so they come from the video. The
  pair spots there match `DANCE_PAIRS`.
- Ultimate Trophy Weapons: the first spawn is south. Slightly west means clockwise, slightly east
  means counterclockwise. The second is NW or NE, then the cardinals. He resolves them in spawn
  order. The last one is always north (Hector's video; the owner confirmed it, November 25), so
  the Learn card and the drill's rule say so.
- Ultimate Trophy Weapons, the weapon types (issue #158, the owner's answer, November 26): the
  first three weapons are an axe, a sword and a scythe in some order, and so are the last three
  (`buildUltimate`: two shuffles of three). No pinned source says so; Hector's video does.
- Ultimate Trophy Weapons, the weapons' own stacks (issue #158, BossMod `WeaponsBait`): the axe's
  Party Stack (Heavy Weight, 6 yalms, on the party in the middle) and the sword's two Light Party
  line stacks (Sharp Taste, 60 by 6 yalms, from him through each healer) show after the answer,
  in Assault Evolved too.
- Ultimate Trophy Weapons, the tornadoes on the floor (issue #158, the owner's answer, November
  26): a weapon's tornado shows at its `TORNADO_BAITS` spot from the moment it appears, not at
  the weapon spot, so it does not move when the baits start. No source gives the distance. A
  later sword pocket leaves out the 4-yalm voidzone of each tornado already on the floor: a click
  there counts as incorrect, as in the Tornadoes drill.
- Ultimate Trophy Weapons, the spawns (issue #158, the owner's choice, November 26): the weapons
  spawn one at a time, so a player reads the direction from the first two. The full fight shows each
  weapon from its spawn time (`FightSeg.spawns`, `ultimateSpawns()`): the weapon's cactbot hit
  ("Weapon 1" to "Weapon 6") minus the delay and duration of its call in cactbot's trigger
  "R11S Ultimate Trophy Weapons" (`ultimateTrophyWeaponsMap`, imported as the extra
  `ultimateCalls`). That gives one spawn every 4 seconds from 3:05.8. BossMod puts the first one
  8.6 seconds before Weapon 1, a tenth of a second later. Practice keeps its own pace: three
  show at once, then one more with each answer.
- Ultimate Trophy Weapons, the tornadoes (issue #79, the owner's answer, November 24): every
  tornado has two baits. Facing in from the tornado, the support stands on its left and the DPS
  on its right, at its edge, 45 degrees off the line to the middle (`TORNADO_BAITS`). After the
  answer, Practice, the full fight and Learn show all eight Powerful Gust cones. A 90-degree cone that
  points 45 degrees off a cardinal runs along the grid, so the arena clips it to a box. An arrow
  from each tornado toward its bait (`aim`, the app's choice) shows which way each cone goes.
  Each tornado is drawn at its BossMod voidzone, 4 yalms (`Maelstrom`, `TORNADO_R`; issue
  #159). BossMod gives no bait spot, so the spot stays at its edge, and a click inside the
  tornado counts as incorrect (the owner's answer, November 25).
- Orbital Omen (Hector's dodge): stay under the boss, at his side, where the #2 lines cross.
  After #1, cross through him to the other side. After #2, cross back.
- Orbital Omen spots under the boss (owner, 2026-12-02, issue #305): the shown spot in each
  middle square is inside his hitbox, about 2.7 yalms from his center, 63 degrees off his
  facing (out of Fire and Fury). At max melee the cross was 10.7 yalms, 1.8 seconds at a walk,
  but the sets of lines go off 1.6 seconds apart (cactbot), so every marker reached the #3 spot
  0.58 seconds late. Under the boss the cross is 5.4 yalms, 0.9 seconds. Hector's video (8:50)
  shows the party inside the target ring. A click anywhere in the square still counts.
- Orbital Omen patterns (owner, November 26, issue #162): the #2 lines always cross at a corner
  of the boss's hitbox, in a middle square (the owner; Hector's video, 470 to 476 s, shows one).
  Each column and each row fires once. The other three sets come in any order: the video shows
  east #1 in an outer row and east #4 in an inner row. The dodge works for every such order.
- Orbital Omen in the full fight (owner, November 25, after a fight review): the last spot
  ("stay there") is checked when the #3 lines go off and again at #4 (owner, November 26: each
  set of lines shows at its own cactbot time), so the run checks that you stay through #4. The first step stays due at the #1 lines, not at Fire and Fury 0.6 seconds later.
  Fire and Fury is two 90-degree cones, front and back. The cross from your side spot to the
  opposite middle square is a straight line through the boss's middle, 63 degrees off his facing,
  so it stays out of both cones. Waiting for Fire and Fury leaves 1 second for the cross: too
  little. Hector's video says Fire and Fury comes "at the same time" as #1; cactbot decides.
- Triple Tyrannhilation (owner, November 26, after a fight review): the drill has one step for
  each of the three Shockwaves, due at cactbot's three "Shockwave" lines, not at the cast. So the
  run checks that you stay behind the rocks through all three hits, and Watch the Correct Moves
  holds the spot until then. Each step shows its Shockwave: a raidwide with the shadow of the
  nearest rock still standing cut out (BossMod's line of sight from the boss), then that rock
  breaks. The hiding zone is the shadow of the last rock, with BossMod's comet radius (2 yalms,
  which BossMod marks as a guess), in the arena. The full fight counts the Shockwaves as the
  raid hits.
- The rock's size (owner, December 1, issue #281): the arena draws every rock, whole or cracked,
  at the radius it blocks (BossMod's comet radius, `ArenaSizes.rockR`), so the Shockwave's shadow
  is as wide as the rock and a hidden player looks hidden. The owner chose this over a small rock
  with its shadow drawn while the step is asked, which would show the answer before the click. A
  raidwide's edge glow leaves its shadow out too.
- The rocks the Line Stacks break explode at their real time (owner, December 2, issue #310): the
  second, third and fourth Line Stacks (cactbot "Fearsome Fireball" 2 to 4) crack the rock they go
  off behind, and it explodes 3.8 seconds later (cactbot "Explosion" 3 to 5, BossMod
  `ExplosionComet`). On the clock this is `Fight.rocks`: the rock burns from the Line Stack
  (`state: "burning"`: whole and dark, with glowing cracks, like the game; the owner's picture),
  then its explosion shows with the rock bursting in it (`burst`: its four pieces pushed apart
  around a flash, in the burning rock's colours, with two short motion lines past each piece; the owner's choice, with no shards flying out:
  too much on the screen), and the rock is gone. Practice has no clock, so the answer that breaks a rock draws it burning, the Line Stack's answer says
  "It explodes 3.8 seconds later: walk out." (from cactbot), and its explosion shows while the
  next step is asked. The owner asked for the real timing in Practice too, so a player learns how
  little time they have to walk out. A countdown tag on the rock was tried and dropped (owner).
- Every Meteorain rock is on the clock (owner, December 2, issue #314): `Fight.rocks` lands each
  set's two rocks with its Cosmic Kiss, burns and explodes the ones the Line Stacks break, and has
  each Shockwave crack the nearest rock of the SW row and clear the one before. The clock alone
  draws them, so they stay on the arena between segments. Before, a tank's Meteorain segments left
  gaps where the whole rocks vanished. No source says when the last cracked rock leaves: it goes 3
  seconds after the third Shockwave, when that segment ends, as before (the owner's choice).
- Meteorain, your meteor: H1 drops it NW, in max melee. H2 drops it SW, in line with the first SW
  rock, farther out. Icy Veins swaps H1 and H2 here. The site follows wtfdig.
- Meteorain rocks (owner, November 25, after a fight review): the rocks near the boss land in his
  max melee, not under him. Before this the app had them inside his hitbox, about 4 yalms out,
  and the stacks "behind" them only about 8 yalms out, level with the real rocks. The spots
  (`METEOR_ROCKS`) are the app's choice, on the intercard lines, at the distances measured in
  Hector's guide video (9:02 to 12:04; the arena is 666 px for 40 yalms): M1's NE rock 20 units
  (video 20.2), M2's SW rock 15.5 (15.4), H1's NW drop anywhere NW in max melee, best at 20
  (22.6; wtfdig's picture 19.5), R2's NE rock 18 (18.2). H2's and R1's rocks stay (34 and 57).
  The party stacks 30 units out behind a rock (`BEHIND_ROCK`; video 28 to 32).
- Meteorain, the healers' markers (owner, November 25, after a fight review): "Meteorain: Your
  Meteor" first asks the healers to go under the boss, so they are the two closest when the
  second set of markers comes (cactbot's "--Meteor Markers 2--", 5:03, a "Meteor markers" line in
  the full fight). Hector's guide video (9:43 to 9:59) and wtfdig ("Bait meteor close") both say
  so. Anywhere inside his hitbox is correct. Then the drop, as before.
- Meteorain, the meteor markers (owner, November 27): a player who baits a meteor carries a meteor
  marker, a fireball over their head (`{t:"meteorMark"}`, on the styles page), until it lands.
  In "Your Meteor" both healers get it once the first step is answered (cactbot's "--Meteor
  Markers 2--"): yours on you (in the full fight on your moving marker), and the other healer's
  on them, as they move with the party (`headMark` with `also`). It goes when the drop step is
  answered. M1 and M2 carry theirs through "First Line Stack", and R1 and R2 theirs through
  "Third Line Stack", until the meteors land as its step is answered. The Learn card "who baits
  each set" puts the marker on each baiter. The Cheat Sheet's picture shows the drop after it
  landed, so it draws no marker.
- The tank tethers in Meteorain are tank busters at 5:09, 5:19 and 5:29.
- Meteorain, what the arena draws (owner, November 25, after a fight review): each Line Stack
  (Fearsome Fireball, BossMod 6 yalms wide) shows after its step. In "Your Meteor" the second Line
  Stack, NE, shows as a cue while you drop, and the healers' drops stay out of it. The marker shows
  on you after the first step, then both healers' meteors land (Cosmic Kiss, 4 yalms) and leave
  rocks. A rock that a Line Stack broke explodes 3 seconds later (ExplosionComet, 8 yalms;
  cactbot's "Explosion" at 5:14, 5:24 and 5:34): the ability list has a "Rock explodes" row for
  each, the arena draws it, and "Third Line Stack" says "The broken rock explodes: walk out."
- Meteorain, the first Line Stack (owner, November 25): the tanks take it in front, so the party's
  spot starts outside the boss's hitbox: a 7-unit circle at max melee on the NW line, inside the
  line. Farther out, a healer cannot get back under the boss in time for the second markers.
- Meteorain, Foregone Fatality (owner, November 25, from Hector's guide video, 9:51 to 11:40): two
  portals appear on random cardinals, and each tethers to one of the two newest rocks. The MT picks
  up the tether to the northern rock, the OT the southern one. The drills draw the portals, the
  tethers and the tanks, halfway along each tether (the app's choice), from the pattern code, so
  "Your Meteor", "Third Line Stack" and "Last Line Stack" have New Pattern. These tethers never
  stretch: they draw red and are named only "Tether". In the first Line Stack, MT and OT stand in
  front of the party. Fight codes made before this build other patterns after Meteorain.
- Meteorain, your rock in "Third Line Stack" (owner, November 25): it stays at the best NW spot, not
  where you dropped it. No mechanic carries a drop into the next one.
- Meteorain, the gap between rocks (owner, November 25): a healer's drop spot keeps 6 yalms from
  every rock already down (`ROCK_GAP`). No source gives the distance at which two rocks explode;
  6 yalms is twice BossMod's trigger radius, which BossMod calls a guess. H1's NW wedge now starts at
  290 degrees, not 285, and H2's SW circle loses the part too close to M2's rock.
- Crown of Arcadia, a raidwide, comes five times.
- Arena Split follows Hector No Buddies (wtfdig `#hector:hector:fixed`), the owner's choice in
  November 2026; before that the app followed Kindred No Buddies. The two differ in the conga:
  Hector puts tanks and ranged north and healers and melee south, so H1 lines up SW and soaks the
  SW tower with M1, and H2 the SE tower with M2. Kindred had supports NW and SE.
- The number waymarks are the "Kindred Outside" preset (naurffxiv's M11S page: 1 to 4 at x 84 and
  116, z 89 and 111; A to D 10 yalms from the middle), the set Hector's video uses so a Fire
  Breath marker can stand on the outer corner. Measured from the video, it matches to 0.1 yalm.
  The app had the Toxic Friends preset (z 87.5 and 112.5), which is made for the inside corner.
- Arena Split after the first towers (owner's answers, checked against wtfdig and Hector's video,
  November 2026):
  - You have a tether in one of the two rounds, not both: the tethers swap in the second round.
    the full fight's Settings pick says which round ("Your Arena Split tether").
  - Each tower knocks the players in it 23 yalms straight away from its middle (BossMod's
    `ExplosionKnockback`, `TOWER_KNOCKBACK`), so where you stand in it decides where you land
    (owner's answers, November 2026, from Hector's video at 13:08). The correct area is the part
    of your tower from which that knockback lands you on the right platform (`towerHalf`, with
    `knockedFrom` and `landsWell`): to cross from the SW tower, about due east or a little
    north-east. The owner pointed out that a whole half was wrong: from its SE edge the knockback
    throws you off the arena.
    - A tether ends on the platform across from its portal. With its portal on your side, stand
      on the side facing the other platform: you land across. With its portal already across,
      you stay (Hector 13:16, wtfdig "KB to other side if you need to stretch tether").
    - Without a tether you stay: stand on the side facing the platform's middle, and you land at
      its other end. Healers start in the south towers, so round 1 without a tether ends north.
    - So the platform you end on depends on your portals: it is no longer fixed after round 2.
      Your portal's side is random each round in the drills and the full fight.
    - Before November 2026 the app counted the whole tower as correct, always put your portal on
      your side, and kept a no-tether player at the tower's end.
  - The split arena is drawn to scale from BossMod's Flatliner file (`BOSSMOD_SPLIT`, issue #89):
    each platform is 20 yalms wide and 40 long, 16 yalms from the boss to its middle, with a
    12-yalm gap. Together the platforms are wider than the square arena, so the arena draws the
    whole split smaller about its center to fit the same box (`splitFramingOf` in `src/lib/splitFraming.ts`).
    Before #89 the platforms were drawn half as wide, and the third puddle covered every lineup
    spot.
  - Follow your platform (the owner, issue 240): drawn whole, the split is 62% of the square
    arena, and the smallest correct areas (a Fire Breath marker spot, a tower half) were 13 to 18
    px on a phone. So on every screen (Learn once answered, Practice, the full fight, the Cheat Sheet) the split
    arena frames the platform you stand on, at the square arena's size (1.6 times larger), from
    its outer portals across the gap and the boss to the near edge of the other platform
    (`splitViewOf`, `SplitView`). The spots that must stay in view decide it: where you stand,
    your last click and the correct spot when it was not, Show Me's spot, where a knockback
    throws you, and in the full fight where your marker runs to. When they are on both platforms, the
    whole split shows, drawn smaller as before. The picture slides between views, unless the
    player asks for less motion. Into the split and back out it slides too (the owner, issue
    302: jumping there in one frame lost track of where you were). In the full fight it eases over the
    fight clock (`SplitEase`, `SPLIT_EASE` = 0.75 s of fight time, the app's choice), so it
    pauses with the clock, runs faster at 2x, and lands at once on a seek or a paused `?t=`
    address. Elsewhere it is a 0.5 s CSS transition. A click is read through the transform, so it lands where it is
    drawn. The cost, accepted by the owner: the far platform and its portals are off the
    picture (a tether to them runs off the edge).
  - Your portal off the picture (the owner, 2026-12-07, issue 408): with a tether whose portal
    is across (every step of your tether round, and a tower when the portal is already across),
    you must see which half your portal is in to know your end. So a portal mark stands just
    inside the picture's edge, where your tether leaves it, with N or S for the portal's half
    (`PortalEdge`, `portalEdgeOf`). Your platform stays framed at its size, so no correct area
    gets smaller. No portal or spot moved; the other players' tethers still run off the edge.
    In the full fight the mark follows your marker and the frame as it eases, and goes with the
    tethers. Not chosen: the whole split while your portal is across (0.62 of the size: the
    smallest correct area at 375 px went from about 19 to 12 px), and framing your platform
    plus the far wall (the far portal is the farthest piece, so that frame is the whole split).
  - Cards show the whole split until you answer (the owner, 2026-12-08, issue 440): a Learn or
    quick-round card asks about both platforms or the far one (where a tower throws you, which
    tower is yours, where the other light party stacks), but a framed platform showed the far
    one as a strip 20 px wide at 1280 px and 14 px at 375 px. So every Arena Split card shows
    the whole split, both platforms and every portal, before the answer, also while you point
    at an answer. After Lock In it slides to your platform by the rule above, so the green
    answer is drawn at the larger size (Fire Breath's smallest correct area: 21 px whole, 34 px
    framed, at 375 px). On a card you pick a button and never click the arena, so the smaller
    picture costs only reading. Practice, the full fight and the Cheat Sheet (always answered)
    keep their framing. Not chosen: the whole split before and after the answer, and #408's
    portal mark (on these cards your portal is already in view).
  - Nothing of the split draws past the floor's square (issues 270 and 274): the split picture
    is clipped to the floor's width (0 to 100), the room that the panel and the list beside the
    arena cover, and a framed platform's outer portals sit just inside that edge. While the side
    portal lines' own portals show (5 yalms past the north or south wall: Fire Breath's last
    step, and its Learn card), the framed platform is drawn smaller (0.76 of the square arena,
    still 1.23 times the whole split), so both of your platform's end portals fit. The smallest
    correct area there is 16 px on a phone, against 20 px on the other steps.
  - Turned down for issue 240: cutting the empty middle (the gap is only 30 of the 161 units
    across, so only 1.14 times larger, and the boss in the gap is squashed), a zoom button (one
    more control to find), and bigger click areas (they help the click, not the seeing).
  - Arena Split: Lineup has two steps (the owner, issue #165). First, before Flatliner, you stand
    close to the boss (up to max melee) on your side, a little south: from there its knockback,
    15 yalms straight out from the center (BossMod), lands you in your lineup spot. The arena
    stays whole until that step goes off (`Scene.splitAfter`). Then you click your lineup spot.
    In the full fight the step comes with the Flatliner cast (`castStart`), and the moving marker
    stands there, then is thrown out. Before, it waited under the boss and walked across the gap.
  - The side portal lines (Majestic Meteorain, BossMod lines at x -21, -11, 11 and 21, 10 yalms
    wide) cover one half of each platform's width, its whole length: the inner half of one
    platform and the outer half of the other, random each round. Sources: Hector's guide video
    (https://youtu.be/w1uuwzhyf5A, 12:31 and 14:44) and wtfdig's Kindred No Buddies pictures,
    checked by the owner in November 2026. Before #89 the app had them over a north or south end.
  - Each round: everyone goes in close, to the middle of the platform's inner edge, to bait the
    puddles; without a tether you bait Fire Breath there first. With a tether you first wait a
    step back (`SPLIT_BACK`, the app's size) until the Fire Breath markers are out, because they
    go on the four players closest to the boss (the owner, issue #167). The full fight judges that wait
    at cactbot's "--Fire Breath Markers--". Then each player goes to their end of the platform
    (owner's answers, November 2026):
    - Your end is where the tower threw you, and you bait the puddles toward it (the owner,
      November 2026): across, you land at your tower's end; staying, at the other end. In the
      full fight your portal is then in the other half.
    - With a tether, your end is the one away from your portal. The four tether portals are just
      outside the outer walls, two on each side, at the ends or near the middle (Hector's video,
      12:34). Your portal is on the other platform's side. The tether goes to the north or south
      wall at your end, just outside the portal lines.
    - Without a tether, your end is the one you were knocked to: the other end from your tower
      (round 1: north for both healers; round 2: the other end from where round 1 ended). A Fire Breath marker goes to
      the number waymark at that end, on its corner nearest the wall, on the side of the waymark
      the portal lines leave safe (the owner's choice, from Hector's video). The number waymarks
      sit on the line between the two halves, as in Hector's video.
  - Tethers go to random roles: two tethered players on each platform, in any mix of roles (the
    owner, November 2026). In the second round the tethers swap: the four untethered players of
    round 1 get them.
  - The tethers on the arena (issue #85, owner's answers, November 2026):
    - The other end of each tether is a portal. The four portals stand 5 yalms outside the outer
      walls (`PORTAL_OUT`), two on each side: one side's pair near the ends (5 and 35 yalms from
      the north wall), the other's near the middle (15 and 25), random each round. BossMod has no
      portal spots, so they come from cactbot's "Tether Collect" trigger: x 69 and 131, 31 yalms
      from the middle (the owner, issue #167; before, 3 yalms, from Hector's video, 13:36). The
      owner first asked for the wall line, then chose these spots, because on the wall line a
      correct tether spot measured under 48 yalms and stayed red.
    - Red when short, blue when stretched. Stretched means at least 48 yalms from the portal
      (BossMod's `StretchDistance`, `TETHER_STRETCH`), which BossMod calls an estimate. The correct
      tether spot must be stretched too, so the part of the wall next to the gap can be incorrect.
    - Every tether shows: yours follows you from the first step (your last click in Practice, the
      moving marker in the full fight). The other three or four show, stretched, when the lineup step
      is answered, on random players at the wall (the owner chose the lineup over the start).
    - At the towers your tether runs from its portal to you, from the start of the towers
      (cactbot's "--tethers--" in the full fight), so you see before the knockback which way to
      go (the owner, November 2026). First Towers and Second Towers both have a tether and a no
      tether pattern in Practice.
    - A tether is a solid cord on a light outline; a guide stays thin white dashes. `/styles` shows
      both. To fit the portals, the whole split arena is drawn smaller.
    - The portals are drawn where the stretch check measures from, cactbot's spot (the owner,
      issue #150), not against the wall. Tethers have their own layer (`tethers`), which is not
      clipped to the floor, so the whole cord shows, from its portal to its player. Puddles and
      the other floor pieces stay clipped.
    - At a tower, your portal is in the half away from where the tower throws you, so the tether
      can stretch: in Practice as in the full fight (the owner, issue #166; `towerPortal`).
  - Majestic Meteor (owner's answers, November 2026): three puddles, one click each. The first
    goes in close at the middle of the inner edge. Each next one goes just outside the last, tight
    against the inner edge (`INNER_STRIP`, the app's choice), toward your end. A puddle drops when
    its cast starts ("--meteor 1--" to "--meteor 3--") and goes off 3 seconds later (BossMod
    `MajesticMeteorAOE`, range 6).
  - The third puddle goes off 0.2 seconds after Fire Breath, so it is still on the floor at the
    lineup. A tether and a marker both stay out of it.
  - When the tethers go off (Majestic Meteowrath, "range 60 width 10 rect"), a line runs from each
    portal through its player. The lineup step shows all four lines after you answer. The other
    players' lines must miss you (`Step.hits`). Hector's video says they "just barely" miss the
    markers; with the app's approximate spots a line can still clip the waymark's corner by up to
    0.6 yalms, so the marker's and the tether's correct areas leave those lines out (the owner's
    choice): the best spot shifts a little off the corner when it has to.
  - With a tether, the correct area at the wall also leaves out (issue #167): each marker's Fire
    Breath (BossMod `FireBreathRect`, a line 6 yalms wide from the boss through the marker), and
    the spots from which your own line, from your portal through you, would hit another player.
    The other players stand at their best spots. Hector's video: the lines "just barely avoid"
    the markers. The best spot does not move.
  - The second and third towers: the tower in the quadrant where your last tether or marker was.
  - Massive Meteor: the four on a platform stack at the middle of its inner edge, next to the boss,
    so the melee can hit him. Learn's Massive Meteor picture shows it there too.
  - Massive Meteor's stack marker (BossMod `StackWithIcon`, no target filter): the owner chose
    "you or a platform-mate". It is on you one time in four, else on any other player, who waits
    near an outer corner of your platform (the app's choice). It shows four arrows in at the player
    and a 5 for the hits. After the answer the marked player stands just north of you and the
    stack's circle is on them. Watch the Correct Moves shows it from the first hit to the fifth.
  - Arcadion Avalanche: he faces one platform and grabs it. The towers knock you to the other one.
    Then go to its far outer corner, past the number waymark, away from the side he turns from. The drill
    shows his turn as a dashed arrow around him (the app's choice).
  - The slam (issue #169, the owner, November 27): a tilted square that leaves the far outer
    corner of your platform safe (cactbot names its casts by that corner, "NE Safe"...). BossMod
    gives a 40 x 40 yalm rect with no origin or angle, so the shape is the app's choice, from the
    telegraph in FFXIVSiggy's video (https://youtu.be/TWoeJotgc3U, 8:07) as the owner read it: the
    edge runs from the far corner closest to the boss to the outer wall, 10 yalms in from the far
    end (`AVALANCHE_CUT`, about 27 degrees). The correct area is that triangle, and the slam over the
    rest shows after the answer. The number waymark is inside the slam, so the answer says "the NE
    corner of the east platform, past waymark 2, at the outer wall" (the owner's choice).
  - After the slam (the owner, November 27): the towers are gone once they go off, and the
    platform he throws is gone once he slams it down (`Scene.gone`, drawn as void). The full fight keeps
    it gone until Crown of Arcadia joins the arena again (`Fight.gone`). The GRABBED lane and tag
    no longer show on it; only the Learn card k-slab still shows which platform he grabs.
  - The tell (issue #169): in the full fight he faces the platform he grabs from his cast start (7:33.1,
    `turn`), not as soon as the mechanic shows. The casts coming up list his cast ("Arcadion
    Avalanche") and the slam ("Arcadion Avalanche slam").
  - Crown of Arcadia joins the arena (issue #169 and #174, the owner, November 27): the outer
    6-yalm strip of each platform, past the square, is hit (BossMod `CrownOfArcadiaArena`).
    The full fight draws both strips from the Crown cast start (7:54.4) until it goes off (`Fight.join`),
    the Avalanche answer ends "Then step inside the square before Crown of Arcadia.", and the
    Timeline row says "Stand inside the square: the outer strips are hit."
  - The lineup step draws, after you answer, every marker at its spot with its Fire Breath line
    (yours too without a tether), and every tether's line (issue #167). the full fight's casts coming
    up show "Tethers" and "Fire Breath markers" (cactbot's "--tethers--" and "--Fire Breath
    Markers--").
  - The portal lines (the owner, issue #150): the lineup question shows only their portals. Each
    line has one portal, at the north or the south end, random each round (`SplitRound.lineEnd`;
    Hector's video, 12:39: "two more that are either north or south"; the owner, November 27).
    It stands 5 yalms outside the wall (`LINE_PORTAL_OUT`): BossMod starts each line at z 75,
    25 yalms north of the center (`BOSSMOD_SPLIT.lineFrom`). Before, the app drew a portal at
    both ends of each line, touching the wall. You work out from them which half the line hits. The half itself, a soft area (`PORTAL_LINE_X`), shows only after you answer, in
    the drills and in Learn's lineup card. In the game the portals show from the start of the
    round; the app shows them with the lineup question.
  - Your end (the owner, issue #151; issue #585): a "YOUR END" tag marks the north or south end of
    your platform, because it changes each round. It shows only after you answer the second
    puddle, the first step that walks toward it, so it never gives the answer away: the player
    reads the portal or where the tower threw them. The answers say why: "Your
    end is away from your portal" or "where you got knocked", and "Each portal line runs between
    its two portals". The safe area still shows only after you answer.
  - Name the hit (the owner, November 2026): after an incorrect lineup click, the screen says
    what is wrong there, in one line (`Step.whyNot`): not your platform, not your end, the third
    puddle, the portal lines, another marker's Fire Breath or tether line, a tether not stretched
    or not at the wall, your own tether line hitting another player, or a marker off the
    waymark's corner. Practice shows it in the prompt bar and the answer card; the run in
    the answer card. The correct area is so small in some patterns that a click a yalm off is
    incorrect, so the reason matters more than the picture there.
  - The towers (the owner, issue #166): after the answer, the four towers go off (Explosion) and
    an arrow shows your knockback from your tower's best side. The tower spots (`SPLIT_TOWER`)
    are the app's, one in each quadrant next to its number waymark, from Hector's video ("one in
    each corner"); cactbot and BossMod give none. The owner is to check them against the video.

### The whole party: M11S

- The rest formation in M11S (from "The whole party" in `docs/decisions.md`):
  - Heartbreak Kick now shows from the start of its 5-second cast (BossMod's
    `HeartbreakKickBoss`), not from its end: from the end, the first hit comes 1.1 seconds
    later, too soon to walk into the tower from behind the boss (owner, 2026-11-28: keep it).
- Void Stardust: the whole party drops the puddles together and stacks together (owner). For
  Comet, R1 takes the gap in front of the boss and R2 the gap behind him (owner). Every player has
  a spread marker while Comet is asked, and the markers go once you spread. This fixed the tank
  and melee marks that stayed into the weapons (#218).
- Arena Split: one plan for all eight through both rounds (`splitPlans`), around your own path.
  Four tethers in the first round, two in each light party, so each platform keeps two players
  with no tether; a player with no tether is never knocked across; as many tethered players cross
  from each side, so each quadrant ends with one tethered player and one marker (Hector's video).
  The tethers swap in the second round. This replaced the random list of other tethered players.
- Ecliptic Stampede: one plan (`EclPlan`) of who is marked and which corner each tethered player
  takes runs through the puddles, towers, tethers and the fireball, so the fireball starts where
  the tethers left everyone.

### Scale and sizes

- The arena is 40 by 40 yalms. One arena unit is 0.4 yalm. No guide states the size. It follows
  from the M11S waymark presets (A to D 10 yalms from the center).
- Sizes come from BossMod (`BossMod.Modules/Dawntrail/Savage/RM11STheTyrant`, read on GitHub). The
  boss hitbox is 5 yalms. The shared sizes and shapes live in `src/data/fights/m11s/attacks.ts`.
- Times come from cactbot (`ui/raidboss/data/07-dt/raid/r11s.txt`). Branch labels in that file add
  offsets, so subtract them.

### Sources: M11S

- M11S's sources list (from issue #94 in `docs/decisions.md`):
  - M11S's Arena Split is an "extra" in its list (`"arenaSplit": "Flatliner.cs"`), read by
    M11S's own parser in `sourceExtras.mjs`, which the list names (`"extrasModule"`). M11S's generated data stayed the same; only its header comment changed.
  - An extra can read cactbot's triggers file too: M11S's `"ultimateCalls":
    "ultimateTrophyWeaponsMap"` names the call table it reads there (issue #158).
