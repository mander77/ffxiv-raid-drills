# Decisions, rejected ideas and fight facts

This file holds what the owner decided while the site was built. A new person or a new Claude
session reads it first, so nobody asks again or undoes a decision. Dates are in 2026. When the owner changes a decision, update
this file in the same commit.

Each fight's own decisions, facts and strat corrections are in its folder, in
`src/data/fights/<id>/decisions.md` (M11S: `src/data/fights/m11s/decisions.md`). Read this file
before a change to the app, and the fight's file before a change to that fight.

## Direction

- November 20: the aim is narrow. Learn the fight mechanics, learn the role positions, and answer
  the same questions against the clock. A screen must work with very little reading.
- The tabs are Home, Watch, Learn, Practice, Challenge and Cheat Sheet (owner, December 8, issue
  #442). The tabs "My job" and "Someone died" were deleted. Git history keeps their code.
- Watch comes first (owner, December 8): see the fight played correctly, then learn it, practice
  it, and test it against the clock. The owner calls Watch "the super cool part of the site". Watch
  is to be each fight's main page: once the site has fight pages (two or more fights, an address
  such as `/m11s`), a fight's own page opens Watch (see "More than one fight").
- The Timeline tab went (owner, December 8, issue #442). A findability test with four
  role-played new players (#441) showed that all four looked for the fight played correctly
  under Timeline first, read Pressure as a timed test, and took 4 to 6 clicks from a Practice
  mistake to the mechanic played correctly. Its "which mechanic comes next" cards are now in
  Learn, and the player, which was a button inside Pressure, is the Watch tab.
- Pressure is now Challenge (owner, December 8, issue #442). "Pressure" was a noun among verbs
  (Watch, Learn, Practice) and did not say what you do there. The owner looked at Test, Test
  Yourself, Pull and Under Pressure, and chose Challenge: one word, and a clean name in the
  address (`/challenge`, `ChallengePage`). "Test" would have clashed with the test files in the
  code. The code was renamed too, so no old name is left (owner's ask): `ChallengePage`,
  `ChallengeStart`, `src/components/fight/` (the full fight on the clock, which the run and
  Watch share), `src/lib/quickRound.ts`, and `useSettingsStore` (`src/stores/settings.ts`, the
  settings of Challenge and Watch). Its saved key went from `raid-drills-pressure` to
  `raid-drills-settings`, with no carry-over: a player's seconds to decide, pattern picks and
  speed go back to the defaults once (the owner said saved data need not keep working while the
  app is in active development). Dated entries below that say Pressure mean Challenge.
- The site has one fight and every job type today (tank, healer, melee and ranged), and can hold more fights (see "More than one
  fight"). The long-term plan is many raid fights and every
  job type (tanks, healers, melee, ranged and casters), each with its own roles (MT/OT, H1/H2, M1/M2,
  R1/R2). A new fight comes from data files, with little or no change to the engine code.
- The site does not replace wtfdig. The owner likes the site's own diagrams, so the plan has a
  reference view of every mechanic in fight order, for a second screen (issue #2), at the top of
  the Cheat Sheet.

## More than one fight (issue #93)

November 24: the site can hold more than one fight. This is step 0 of issue #99 (a job that
drafts a new fight). M11S is still the only fight, so nothing changed for the player.

- Each fight has a folder, `src/data/fights/<id>/`. Its `index.ts` exports one `FightData`
  (`src/types/fightData.ts`): its names and strats, sources, drills, cards, pictures, timeline,
  abilities, reference, arena sizes and full fight. `FIGHTS` in `src/data/fights/index.ts` lists
  the fights. The shared code reads a fight only through `FightData`, never from a fight's files,
  so a new fight needs no change to the shared code. A made-up test fight in
  `test/fixtures/testFight/` proves it: it opens every tab.
- The M11S files kept their names and shapes; `m11s/index.ts` only joins them up. The moves came
  in a commit of their own, so branches that change the M11S files rebase over them.
- Parts that every fight uses moved out of the M11S files: the category names
  (`src/data/categories.ts`), the fight types (`src/types/`), the boss's moves in a scene
  (`src/lib/scene.ts`), the source lookups (`src/data/sourceLookups.ts`), the Cheat Sheet lookups
  (`src/lib/reference.ts`) and the moving marker (`src/data/route.ts`, which stayed where it was).
  No data value changed: every pattern, picture, card and fight builds the same as before.
- Addresses (owner's choice): a fight's pages start with its id, `/<fight>/<tab>`, such as
  `/m11s/learn/k-sword`. The id comes first because it is the widest part. Rejected:
  `/<tab>/<fight>/...` (harder to tell from mechanic ids and codes) and `?fight=<id>` (easy to
  drop when a link is copied by hand).
- With one fight, an address needs no id (`/learn/k-sword`), and the header shows no picker.
  The routes, the chooser and the picker are already built and tested; they show once `FIGHTS`
  has a second fight (owner's choice: build now, hidden).
- A fight's own page opens Watch (owner, December 8, issue #442): Watch is each fight's main
  page. Not built yet: today `/m11s` with no tab is Home inside the fight (`inFight` writes Home
  as the fight's base, and `tabOf` reads `/m11s` as Home), with the fight's own Home picture. To
  build it, the Home tab must link to the site's Home (`/`) and `/<fight>` must open
  `/<fight>/watch`; with one fight `/` stays Home. Planned work, for when a second fight comes.
- With two or more fights, an address with no id asks the player to pick a fight, then opens
  the same page in it (owner's choice). This holds for old shared links too: the owner chose
  "every bare address asks" over "old deep links open M11S". The header's fight picker opens the
  same tab in the other fight.
- Saved data: progress (`raid-drills-progress`, version 2) and the pattern picks
  (`raid-drills-settings`, version 2) are kept for each fight. The seconds to decide, the pause at each mechanic,
  the speed and the role stay shared. The owner said old links and saved data need not keep
  working while the app has no real users, so saved progress of version 1 is dropped. The
  pattern codes still build the same patterns: every `random()` call stays in its order.
- Fight-only fields (issue #263, December 2): the shared types name no M11S mechanic. The Arena
  Split is `Fight.platforms?` (its span, the strips that join the arena, the platform that is
  gone) and `Scene.platforms?` (the scene is on two platforms; its gone platform and the step
  that splits it). A fight whose arena never splits leaves both out. The sword, axe and scythe are
  `WeaponOverlay` in `src/types/weapons.ts`, which `Overlay` includes; a scythe on the floor carries its
  safe square (`safe`). `FightSeg.turn.weapons` became `turn.hidden`. `ArenaSizes.split` stays:
  a generic split arena with its platforms, portals and tether stretch. The rock, the tornado and
  the portals are still shared overlay kinds; the plugin system below would move them.
- A plugin system, later, not now (owner's choice, December 1): the site is meant to hold many
  fights, so in time each fight may bring its own overlay kinds (with the components that draw
  them), its own arena features (such as the Arena Split's platforms) and its own hooks into the
  engine, through a registry, so the shared code names no fight. Not built yet, because one
  fight is too few to know which extension points the next ones need, and a registry makes the
  code harder to follow. Until then a fight is a `FightData` in `FIGHTS`, and a fight-only field
  sits in an optional group in the shared types (`Fight.platforms?`), or in its own type
  (`WeaponOverlay` in `src/types/weapons.ts`), never loose among the shared fields. Build the
  registry when fight 2 or 3 shows the need: when each new fight adds members to `Overlay` and
  cases to `Shape.tsx`, fills the shared types with groups that only one fight uses, or puts
  `if (the fight has X)` branches in the engine. Start with the overlays, where fights differ most.
- December 5 (issue #345): the fight-only fields that were still required or loose became
  optional groups. `ArenaSizes.tornado` and `ArenaSizes.rockR`, `Fight.rock` and
  `FightRules.rock` are optional: a fight with no rocks or tornadoes leaves them out, and the
  arena draws none. `Scene`'s tethers are one group, `Scene.tethers` (`you`, `party`, `take`,
  `resolveStep`), as are a `Picture`'s (`party`, `take`), and its spawning pieces are
  `Scene.spawning` (`play`, `ahead`). The test fight gives none of them. The contract,
  `FightData` with `ArenaSizes` and `ChoiceRow`, moved from `src/data/fights/types.ts` to
  `src/types/fightData.ts`, so the engine imports nothing from `src/data/` but the catalogue.
  Biome's `noRestrictedImports` now enforces the import direction: the engine never imports a
  fight's folder, and `src/data` never imports a component. The lint override for the data
  files is a glob over every fight's folder, so fight 2's `byJobType` keys pass too.
- December 6 (issue #352): tests find elements by role and text, never by a lucide or Tailwind
  class. An icon has no role, so a test compares what it draws with the icon itself (`drawsIcon`).
  What only the real CSS shows (the prompt bar that sticks on a phone, a chip row's fade) is a
  browser test, `e2e/layout.spec.ts`. Every section of the styles page is named by its heading, so
  a test, and a screen reader, finds it by role. The shared test set-up is in `test/render.tsx`
  (`resetStores`, `openRoute`, `stubMatchMedia`). The mechanic barrels hold only what other files
  import, and knip reports no unused export outside shadcn/ui's own files.
- December 7 (issue #384): the engine tests name no fight. A test in `test/lib`,
  `test/components`, `test/hooks`, `test/pages` or `test/stores` runs on the made-up test fight,
  on `ENGINE_FIGHTS` or on a small scene of its own, so it can fail for a second fight. Each M11S
  case moved, with the same checks, to `test/data/fights/m11s/`; none was deleted. The test fight
  is the default fight of `test/render.tsx`, and `renderAppAt` is in `test/renderApp.tsx`, so a
  test that draws only a component loads neither M11S nor `App`. M11S's small component and
  page cases share three files (`arenaPictures`, `components`, `pages`): each new file adds its
  own start-up time, and with one file per engine test the run was about 1 second slower. A
  rule that needs a part the test fight does not have is still tested on M11S only: weapons and
  their spawns, puddles that fade, a stack or meteor marker, a step cue, a later tether, a
  platform that goes, a quick round of 12 cards, a second Learn card, a raidwide Timeline card,
  an answer that is one role's alone, and a pick in the player's address.
- December 6 (issue #350): one name per idea in the engine, with no change in behaviour. A line of
  the cactbot timeline on the clock is a `TimelineLine` (`Fight.lines`, in `fight/lines.ts`); a row
  of the Timeline tab is a `TimelineRow`. "Reach" is only the boss's: a taken tether's distance is
  `onLineWithin`, a tether's length its `stretch`, a rock's radius on the clock `rockR`. How the
  Arena Split frames a platform is its framing (`SplitFraming`, `src/lib/splitFraming.ts`); a
  frame is one step of the clock. Where you went for a step is `YourSpot`. The progress store
  takes one `Answer` object, `segStops` takes its options as an object, `buildHits` is an ordered
  list of rules (`HIT_FINDERS`), and `runnerAt` is split into small named moves. The clock's
  numbers (`SEG_STAYS`, `ASK_BEFORE_HIT`, `JUST_BEFORE`) are named in `times.ts`, as the app's
  choice. Dumps of every hit and of 1.5 million runner samples match the old code.
- December 6 (issue #349): Practice and the full fight (then on Pressure) share one layout, `PlayLayout`
  (`src/components/PlayLayout.tsx`), and the bar over their lists is `BarBox`. A screen gives
  its head (a prompt or the cast bar), whether it sticks below lg, its panel, its bar and its
  list; the layout places them. Both screens measure the same as before at 1280 px and 375 px.
  "Your drills in fight order" is `drillsFor`, and every sort in fight order uses
  `inFightOrder` (both in `src/lib/practice.ts`). A drill is found by id with `drillById` in
  M11S's own code and tests, and with `practiceDrill(fight, id)` in the tests of shared code.
  The Ecliptic fireball cards keep their own party build: it uses the card's seed, not the fixed
  one `fromDrill` gives a picture's party, so it is not the same build.
- December 5 (issue #346): `LiveArena` was two components behind one prop: a missing `runner`
  meant Practice. The fight clock's props are now one optional `clock` prop
  (`LiveArenaClock`), so the mode is one visible fact. What the arena draws is chosen by
  `arenaPieces` in `src/lib/arenaPieces.ts`, a plain function with its own test, and
  `LiveArena` only draws it. `pickSpot` and `correctLabel` moved into `clock`: Practice
  always labels the correct spot, and its arena takes clicks exactly when it has
  `onPointClick`.

## The prompt that drafts a new fight (issues #99 and #97)

December 7: `docs/new-fight.md` holds the prompt for the job that drafts a new fight.

- It asks the owner for the resources first (owner's request): the wtfdig address, guide videos,
  raidplans, the static's own notes, and where the static differs from the guide.
- The mechanics that fights share become one common library (owner's request), so a spread, a
  stack or a tower looks, reads and behaves the same in every fight. Only the times, the spots
  and the sizes differ. M11S moves onto the library too. This replaces the rule of issue #97
  that the job never changes M11S: the move is allowed only when every M11S pattern, picture,
  card and full fight builds the same as before, proved by a test.
- The owner's aim is a draft that is 90% correct for every job type. Issue #99 expected 60 to 70%.
  The prompt reports its own accuracy for each mechanic and job type, so the number is measured.
- The job stops for the owner three times: after the plan, after the library's design, and
  before it pushes. It never merges.

## Each fight loads on its own (issue #263)

December 2: a fight's data is no longer in the first file a visit loads.

- `FIGHTS` is a light catalogue: each fight's id, names (`fightInfo.ts`) and `load`, an
  `import()` of its folder. The header, the fight picker and the chooser read only the catalogue.
- `FightGate` loads the fight of the address once (`loadFight`, a promise cached per fight) and
  waits for it with React's `use`, behind App's Suspense: the same empty space a page shows while
  its own file loads, so the layout does not jump. `useFight` reads the loaded data
  (`FightDataContext`). The cached promise carries `status` and `value` once it settles, as
  React's docs show, so `use` gives a loaded fight at once, with no wait.
- No quiet fallback to the first fight. With one fight, every address is in it (`scopeOf`). A
  component outside a fight's pages has no fight: `useFight` throws. The styles page loads every
  fight (`loadEveryFight`) and draws its samples at the first fight's sizes, on purpose.
- The settings store keeps each fight's saved picks as they are; the fight cleans them when the
  page reads them (`choicesOf`), so the store needs no fight's data at start-up.
- Home and its picture: Home is a fight page, so it waits for the fight like the others, and its
  banner draws from the fight's Learn pictures. With one fight, `/` loads M11S beside the first
  file: the same bytes as before, in two files. With two or more, `/` is the fight chooser and
  loads no fight. Rejected: a picture made in advance for Home (a second copy of a picture to
  keep in step) and M11S in the first file (what the issue removes).
- Measured with the test fight added as a second fight, a production build, Chromium at 4x CPU
  slowdown, median of 7 loads of `/`: before, 685 kB of script (220 kB gzip) and 231 ms of
  script time; after, 453 kB (152 kB gzip) and 187 ms. M11S alone is 224 kB (65 kB gzip). With
  M11S as the only fight, `/` loads 684 kB (221 kB gzip) before and after.
- With one fight, the built page preloads its data's file and the files it imports
  (`preloadFight` in `vite.config.ts`, `rel="modulepreload"`), so the browser fetches them
  with the first file, not after the app has run. Measured on the built site, a phone at 375 px
  with Lighthouse's mobile throttling (150 ms RTT, 1.6 Mbps, CPU 4x slower), cold cache, median
  of 5 loads: the fight's file starts at 0.19 s, not 1.7 to 2.2 s; `/watch` shows its player at
  3.17 s, not 4.32 s, and `/learn` its card at 2.61 s, not 3.38 s. With two or more fights, the
  address says which one, so the page preloads none.
- Tests: `test/render.tsx`'s `render` and `staticMarkup` draw a component inside a fight (the
  test fight unless a test names another, since issue #384), and `renderAppAt`
  (`test/renderApp.tsx`) draws the whole app in an awaited `act`, as React asks when a draw waits
  for data. `test/fights.ts` loads every fight (`FIGHT_DATA`).

## Standard attacks (issue #110)

November 24: every fight draws its attacks with one set of functions, `src/lib/attacks.ts`.

- Two pull requests (owner's choice). The first adds the library, `fromBossmod`, the "size
  unknown" mark and the attacks on the styles page. M11S does not change. The second moves
  M11S's drills and pictures onto the library, and checks that each one builds the same as before.
- `proteans(from, angle, range, count = 8)` was added after the first ten (owner's request):
  the clock spots, eight cones evenly around one source. The source is not always the boss, so
  the styles page draws no boss (owner's correction). It lists proteans with the other attacks.
- All ten attacks of the issue are built now, also those M11S does not use (owner's choice):
  raidwide, circle, donut, cone, line, cross, half arena, knockback, puddle and tower. A new
  fight, such as M10S, then draws with no new code.
- Each function takes its size in yalms. `standardAttacks(arenaHalf)` gets the scale from the
  fight's arena (`BOSSMOD_ARENA_HALF`), so a fight with a bigger arena draws to scale. M11S and
  M10S both have a 40-yalm arena: 2.5 units a yalm.
- An ability with no known size (`shape: "unknown"`) draws a dashed grey ring with a "?"
  (owner's choice), never the orange of a real attack. Its size (`UNKNOWN_R`) is the app's
  choice. The import keeps such an ability, with its text; it does not stop.
- A cone keeps three points on its round edge up to 90 degrees, as M11S's `cleave` draws it. A
  wider cone gets one more point for each 45 degrees.
- A knockback has its own overlay (`{t:"knockback"}`): wide, hollow arrows out from its source,
  like the push in the knockback icons (icons.tsx, rule 5; owner's request). Thin white guides
  were too faint to see.
- A tower can show its soak count (`soak`): one dot per player, spaced evenly around its ring,
  turned 30 degrees from the top (`SOAK_TURN`), in the players' highlight colour (icons.tsx, rule 2: a dot is a player).
  Owner's choice, after trying the tower icon with a number (in the middle a waymark covered it;
  on the ring the number was too small, or the badge took too much room or did not match the
  app) and the dots in a pill. A puddle can
  carry its life in seconds (`life`).
- On the styles page, "Knockback Arrows" and "Tower to Soak" have these names because the
  mechanic kinds "Knockback" and "Towers" already have cards there. "Knocked Back" shows the
  knockback on one player: its arrow from the player to where they land.
- A line stack has its own look (issue #216, owner's choice, November 27): the same orange line as
  a line to dodge, with pairs of arrows from both edges pointing in at its middle line, like the
  stack marker's (`ATTACK.lineStack`, `stack` on a band). The sword's Sharp Taste, Fearsome
  Fireball, and Two-way and Four-way Fireball use it. Before, they looked the same as the sword's
  cross. Other options were a stack marker on the marked player, a dashed edge, or no change.
- The styles page lists the markers on a player and the line stack ("Stack Marker", "Spread
  Marker", "Meteor Marker", "Line to Stack In") with the mechanics that draw them, found by building every
  drill's patterns (issue #216). "Line to Stack In" has this name because the kind "Line Stack"
  already has a card there.
- Rejected: an attack's picture beside each mechanic kind's icon on the styles page. A kind does
  not always map to one attack. Every attack is in the Standard Attacks section instead (owner's
  choice).
- The Cone sample is a wedge from near the middle of the arena out to its edge (60 degrees, 20
  yalms), so it reads as a cone and not as half the arena (owner's request).
- M11S's knockbacks are standard knockback arrows, not guides (owner's choice, November 24). A
  guide is a move you make; a knockback throws you, so it gets the wide, hollow arrow of the
  knockback icons. The guides stayed at first because the standard knockback (arrows out from a
  source) did not show where each player lands. Now `knockback(from, distance, on)` does: with a
  player's spot `on`, it is one arrow from that spot, straight away from the source, to where the
  player lands. `thrown(from, to)` is the same arrow for a throw whose distance no source gives.
  - Arena Split towers (`k-split-kb`): `knockback` from the tower, `TOWER_KNOCKBACK` (BossMod).
    It lands on the same spot the guide ended on before.
  - Flatliner lineup (`k-split-side`): `knockback` from the arena's center,
    `FLATLINER_KNOCKBACK` (BossMod's Flatliner: 15 yalms). Each answer stands close to the boss,
    where the throw lands it in the middle of its spot. Before November 2026 this said BossMod
    gave no distance, and `thrown` ran from the center to the lineup spot (about 18 yalms).
  - The made-up wrong answers (`k-split-kb` "same platform", `k-massive` "a knockback only",
    `k-slab` "knocked to the platform he faces") use `thrown` to the spots they used before.
  - The arrows are drawn in their own layer, `pushes`, over the waymarks, the boss and the
    weapons and under the labels and the players (owner's request: a waymark must never hide
    the push). That layer is not clipped to the floor.
  - Practice and the full fight already throw your mark at a knockback (`Step.knock`); they draw no
    arrow, and this did not change.
  - The guides that are moves you make (routes, walks, the Ecliptic tethers' paths) stay guides.
- A raidwide has its own overlay (`{t:"raidwide"}`, owner's choice, November 24): the whole floor
  in the attack's tint, with a wider orange glow inside the floor's edge, so it reads as "the
  whole arena is hit" and not as a big circle or a half arena. It has no size: before, it was a
  circle of radius 72 (`RAIDWIDE_R`, now gone) that the arena's clip cut to the floor. The tint
  covers any floor the arena clips to; the glow follows the square arena's edge (no raidwide
  picture is on the split arena today).

## Planned work

The plans are GitHub issues in `mander77/ffxiv-raid-drills`. Read them with `gh issue list` and
`gh issue view <number>`. The issues were written on November 20, before some later changes, so
make sure that each one still matches the code before you start it.

- Issue #2, the reference view (November 22): it lives at the top of the Cheat Sheet, in place of
  "Positions to remember", not in a new tab, so the phone keeps its short list of tabs. It is one
  scrolling page, not one mechanic at a time. Each mechanic gets
  one key picture, not one per Learn card: 26 mechanics in fight order (`REFERENCE` in
  `src/data/fights/m11s/reference.ts`), each with the answer picture of one Learn card for your role, the
  one-line rules of its Learn cards (1 to 3), its time and a Learn link. Together they hold every
  Learn card once. The text is the cards' own rules, so the sheet adds no strat text of its own.
  The hand-written lines and the sword example picture went away (owner's choice).
- Issues #18 to #22, label "rebuild": rebuild the site in React, one step per issue and per
  branch, in order. Each step brings its tabs back.
  - Why: the owner set new long-term goals. The site must be easy to maintain, simple, fast and
    the same in every browser, and it should use trusted standard libraries over home-made code.
    The owner was fine with a full rebuild, so React won as the most widely known choice.
    Tailwind and shadcn/ui replace the hand-written CSS and controls, and Playwright tests in
    Chromium, Firefox and WebKit check every browser.
  - November 21: the owner switched from the Preact plan to this rebuild. Pull request #17
    (Preact phase 2) was closed without a merge, and issues #5 to #10 were closed as not
    planned. Phases 0 and 1 of the Preact plan were published. Svelte, Blazor WebAssembly and Elm
    were rejected earlier, and that still stands: Blazor on download size and start time on
    phones, Svelte because its reactivity already changed once (runes).
  - November 21, later: the rebuild starts from scratch on its own branch, `rebuild`. The owner
    dropped the old tabs there and chose the default Tailwind and shadcn/ui look over the old
    site's look. Each step is a branch from `rebuild` and a pull request into it. The live site
    stays on `main`, with the old version and all its tabs, until every tab is back. Then
    `rebuild` merges into `main` in one go. The old code stays in git history on `main`.
  - The stack: React 19, TypeScript and Vite; Tailwind CSS v4 and shadcn/ui (Radix) with its
    standard theme; React Router for the routes; Zustand with `persist` for state kept in the
    browser; Vitest and Testing Library for unit tests; Playwright on Chromium, Firefox and
    WebKit for browser tests; Biome to lint and format; lucide-react for icons, all of them
    through one file, src/components/icons.tsx, named by their meaning (owner's choice).
    Hosting stays on Cloudflare.
  - Keep `src/data/` and `src/lib/geometry.ts` as they are. They are checked against cactbot and
    BossMod.
  - The arena stays SVG, drawn by React components, not a canvas or a game library. The full
    fight's per-frame parts run in a requestAnimationFrame loop that updates elements through refs.
  - Rebuild 1 (#18): the header and the Cheat Sheet, in the default look. Any other address opens
    the Cheat Sheet until its tab is back. The Cheat Sheet lost its "Learn →" links and "Your
    progress" box for now: Learn and the scores come back in later steps.
  - The role is in a Zustand store (`src/stores/role.ts`), saved under "raid-drills-role" (it was
    the slot, under "raid-drills-slot", until issue #447).
  - The React code follows the usual React layout, so a React developer finds things at once:
    `pages/` (one per route), `components/` (shared parts), `components/ui/` (shadcn/ui, as its
    CLI writes them), `hooks/`, `stores/` and `lib/`. Click logic lives in handlers, not in
    effects (React's "You might not need an effect").
  - Biome checks every file in `src/`, `test/`, `e2e/` and `scripts/` (globs in `files.includes`
    in `biome.json`), but not `src/data/` (except `fightInfo.ts` and `reference.ts`). The owner
    chose to format the other files kept from the old site too (`party.ts`, `util.ts`,
    `geometry.ts`, `types.ts`). Later (December 2026) the owner chose one standard for the whole
    code: Biome formats M11S's data files too.
  - The entry bundle is 155 kB (gzip), from 61.5 kB for the old site with every tab. React DOM is
    about 65 kB of that, and Radix and floating-ui, behind the tooltip and the toggles, about
    35 kB. Since Vite 8.4.0 the entry also holds the chunks that several pages share, so it grew
    from 129 kB, but each page loads less in total.
  - Every page but Home loads only when you first open it (issue 257): `React.lazy` in `App.tsx`,
    under one `Suspense` around the routes. React Router's route `lazy` works only with a data
    router (`createBrowserRouter`), and the site uses the declarative `BrowserRouter`. The router
    changes the address in a transition, so a tab switch keeps the old page up until the new one
    is ready; the empty fallback (`PageLoading`, a screen tall) shows only on the first page of a
    visit. The fight data stays with Home, because Home's picture needs it.
  - Sonner, the toasts, loads with the first toast, such as Share's "Link copied", not with the
    page (the owner's choice, issue 257, though issue 29 plans more toasts): `toastSuccess` in
    `stores/toast.ts` tells `Toasts` to draw the Toaster, then loads sonner. Sonner shows a toast
    sent before its Toaster is drawn once the Toaster is there.
  - A file that does not load never leaves a blank page (issue 337). A deploy removes the old
    build's files, so a tab opened before it fails on its next new page. Vite then sends
    `vite:preloadError` (Vite's "Load Error Handling"); `main.tsx` reloads the page, once per
    visit (`reloadOnce`, a flag in `sessionStorage`), which brings the new build. If it still
    fails, `PageErrorBoundary`, around the routes, shows "This page did not load." and a Reload
    button, with the header still there; a new address tries again. It is a class component,
    as react.dev shows, not the `react-error-boundary` package: one boundary needs no new
    dependency. `loadFight` forgets a load that failed, so the next try loads again.
  - Keep the `TS note:` comments, and add notes for the React features too.
  - Rebuild 2 (#19): the arena pictures are React components in `src/components/arena/`. Before
    the old `arena.ts` was removed, a test drew every Learn picture (before, after and with each
    answer previewed) and the pieces of 25 random patterns of every Practice drill with both, and
    they were the same. Snapshot tests of every Learn picture keep them the same from now on. The
    arena's own styles (`arena.css`) sit under the `.arena` class, so its short class names, such
    as `ring` and `tag`, never touch the rest of the page. The shared pieces (rule box, last
    answer, step chips, setup text, tally, chip row, HUD prompt) use shadcn/ui's Alert and Badge.
  - Rebuild 3 (#20): Home, Learn and Timeline are back. A card is in the address
    (`/learn/k-sword`), and `/learn` alone opens the card you were on, or the first one. Your
    scores are in a Zustand store (`src/stores/progress.ts`) under "raid-drills-progress"; each
    tab's round count (correct of done) is kept until you reload, and an answer for another role
    starts a new round. Home's "Start Here" cards link only to tabs that exist. On a phone the
    Lock In bar is fixed to the bottom of the screen once you pick an answer: a sticky bar would
    stay inside the answers' column, under the picture, off screen.
  - Rebuild 4 (#21): Practice is back. The address always names the pattern
    (`/practice/<mechanic>/<code>`): a mechanic with no code, or a broken one, gets a new code, and
    Next mechanic and New Pattern make a new one. The rules (build a pattern from its code, answer
    a step, the phase after it, where the boss stands) are plain functions in
    `src/lib/practice.ts`, with tests. The pictures and the boss's turns match the live site for
    the same code. A try with Show Me does not count in your score, as before. Choosing a spot on
    the arena takes a pointer; the buttons around it all work from the keyboard.
  - November 21: a naming clean-up, so one idea has one name (CLAUDE.md, "Words in the code").
    The addresses and round names are the tabs' names (`/learn`, `/practice`, `/timeline`); a
    Practice mechanic is a drill (`Drill`, `DRILLS`, `DrillRun`); Learn and Timeline cards are
    `LEARN_CARDS` and `TIMELINE_CARDS`; "phase" means only a fight phase, so a step's state is its
    status; `look` is a colour, so a look-ahead step is `Step.lookAhead`; the ability categories
    are spelled out (`Category`, `CategoryIcons`); `f1` (which rounds to 2 decimals) is `round2`.
    Only names changed, never a value, in `src/data/` too, with the owner's OK.
  - Rebuild 5 (#22): Pressure (now Challenge and Watch) is back: the quick round, the run and Watch the Correct Moves, with
    shared player links (`/pressure/<code>[/<picks>][?t=<s>]`). The fight clock's rules (the skip
    to 3 seconds before a mechanic, when a step can be answered, the result hold, the 3-2-1, the
    look-ahead answer) moved from the old screen code into plain functions in `src/lib/fight.ts`,
    with tests; the numbers are the same. The clock runs outside React, in a ref; one frame loop
    moves it, and the parts that change every frame (cast bar, timeline, your marker, the ring)
    update through refs (`useFightFrame`), so React draws the arena only when what it shows
    changes. New picks or another role build the same fight again at the same moment. The quick
    round keeps its own counts and adds each answer to your scores, as before. `PracticeArena` is
    `LiveArena`, since the fight uses it too. The unused `LS`, `esc` and `el` helpers are gone.
    "Run" now means only the scored full fight, with the owner's OK: Practice's `DrillRun` is
    `DrillScreen` (one go at a drill is a try), the quick round ends with Go again like the other
    rounds, and a weapon run in `src/data/fights/m11s/mechanics/weapons.ts` is a jump set (`JumpSet`, `buildJumpSet`).
    Names only, never a value.
  - Rebuild 5, after review: the player's Settings opens in a shadcn/ui Sheet, from the right on a
    wide screen (the arena stays in view) and from the bottom on a phone. The owner chose Sheet
    over Drawer: Drawer's drag to close would fight the drag of the weapon cards, and it needs a
    second component on a wide screen. The fight's keys leave Settings alone, and the player does
    not pause while it is open: a pick builds the fight again at the same moment.
  - Rebuild 5, after review: the whole arena must be on the screen during the fight, with no
    scroll. The arena is as large as the room from its top to the bottom of the screen
    (`useFitToScreen`). On a wide screen the play bar sits beside it, above the panel; it is no
    longer sticky, since it covered the map. The prompt is always two lines tall, so a longer one
    does not push the arena down.
  - November 21: the rebuild went live. `rebuild` merged into `main` with a fast-forward, and
    the `rebuild` branch is no longer used: new work branches from `main`. The old site's
    addresses open Home, and its saved scores and settings (`m11s.` keys) do not carry over.
  - Issue #29: four hand-built parts are now shadcn/ui components. The More/Less setup text is a
    Collapsible (removed again in issue #58: the setup now always shows in full), Share confirms a copied link with a Sonner toast (the Toaster is in `App.tsx`,
    light theme), the quick round's timer is a Progress, and the end of the run lists the
    mechanics to practice as Items. shadcn's Progress keeps `value` for the bar's width only, so
    `TimerBar` passes `aria-valuenow` too. Biome's `useSemanticElements` rule is off for
    `src/components/ui/` only (`overrides` in `biome.json`), so the CLI's files stay as it writes
    them: its Item puts `role="list"` on a div.
    The CLI also added `next-themes`, which shadcn's toast file uses to follow a dark theme. The
    site has none, so it does nothing here; the owner chose to keep it, so the file stays standard.
  - `.gitattributes` keeps LF line endings in every text file, on every computer. Before it, a
    Windows checkout turned files into CRLF after a branch switch, and the lint failed.
  - The theme (after many palettes with the owner): quiet, so the arena stays the focus. Ink
    text and buttons, a slate header band (`536E8B`, a little darker than the palette's `5E7A97`
    so white text reads at 4.9:1), and celery (`DAEAAE`) for where you are: the active tab and the
    line under the header. The palette came from the Figma color palette generator (DAEAAE,
    836996, 5E7A97, 4E7E5A); its mauve and green were left out, because purple means "saved for
    later" and green means correct. The owner rejected an accent that follows the role (DPS red
    looks like "wrong"), and brighter accents (teal, magenta, yellow, coral) as too bright. The
    selected Role and Group are celery, like the tab you are on; the Role does not take its game
    colour, so the header never changes colour. The chrome has no other colour. Fonts: Saira Condensed
    for names, tabs, headings and big numbers, Source Sans 3 for text, both bundled. The page does
    not jump when they load: the build preloads their Latin files (`preloadFonts` in
    `vite.config.ts`), and each has a fallback face in `src/app.css`, Arial resized to the web
    font's metrics (values from fontaine, checked by `test/app.css.test.ts`). Fontaine's Vite plugin
    was tried and dropped: it wrote a fallback for every subset file, with the wrong sizes for the
    non-Latin ones.
  - Light and dark mode with a Light / Dark / System menu, as in shadcn/ui's dark mode guide for
    Vite: our own ThemeProvider sets the class on <html> (next-themes renders a script tag that
    React 19 warns about), and a script in index.html sets it before the page draws. The arena
    stays sand in dark mode, so it is the brightest thing on the page.
  - The theme has no chart colours (`--chart-1` to `--chart-5`) and no sidebar colours
    (`--sidebar`, `--sidebar-foreground` and so on), though shadcn/ui's theming guide lists them.
    The owner chose to add them only when a Chart or Sidebar component comes in, since nothing
    uses them today. Then the sidebar colours take the site's own colours (card, foreground,
    primary, accent, border, ring), not shadcn's neutral ones, whose blue active item in dark mode
    does not fit the quiet chrome. The charts may start from shadcn's neutral grays. The CLI does
    not add them cleanly: the `chart` item brings no colours, the `sidebar` item brings old v3
    names (`--sidebar-background`, in HSL), and `init` would overwrite the theme. Copy the names
    from the theming guide (https://ui.shadcn.com/docs/theming) and the `cssVarsV4` values from
    https://ui.shadcn.com/r/colors/neutral.json.
  - Arena size: one rule on Learn, Practice and the full fight (`ArenaFrame`). The arena is as large
    as its column, but never taller than the room down to the bottom of the screen, so all of it
    is in view; at most 720 px, and at least 360 px, so it fills a phone's width. The header
    takes two rows on a wide screen (the strats beside the name, Role and Group beside the tabs),
    so the arena gets more room.
  - The header stays at the top of the screen only on a wide screen (lg and up), where it is two
    rows. On a narrower screen it is three rows (159 px at 390 x 844) and covered the top of the
    arena, so there it scrolls away with the page. NN/g, Smashing Magazine
    and Adobe all advise against a tall sticky header on a phone. A header that hides on scroll
    down and comes back on scroll up is the next step, if players miss the tabs on a phone.
  - The full fight on a wide screen (lg and up): the arena has the left column to itself, from the top;
    the cast bar, the prompt and the controls sit beside it. The countdown ring stays on the
    arena, around the boss. At 1280 x 800 the arena went from 494 to about 600 px. Three columns
    were turned down: the height limits the arena, so a third column would only narrow it.
  - The player's controls (owner's choice): a thin bar like a video player's, the slider across the top and the buttons in one row under it, past a thin line. Under the slider, a tick marks where each mechanic starts: point at it for its name (a shadcn Tooltip), click it to go there. The ticks are our own, not a datalist, which browsers draw without names, or not at all:
    play, the slider, the time, a speed menu, and icon buttons with tooltips for Start over, New
    fight and Settings; the keys are in the play button's tooltip. Beside the arena: the cast
    bar with the casts coming up under it, the prompt, then the mechanic, which scrolls in its
    own box when long. The page does not scroll at 1280 x 800.
  - On an extra-wide screen (xl, 1280 px and up) the player has three columns: the mechanic on the
    left, high up where you read it; the arena and its play bar in the middle; the cast bar, the
    casts coming up and the prompt on the right. The page container widens there (max-w-7xl), on
    every page, so the header lines up and the arena keeps its size.
  - In the player the cast bar always sits directly over the mechanic, on every screen (owner's
    choice): what the boss casts, then what it means. Extra-wide: cast bar and mechanic on the
    left, the prompt and the casts coming up on the right. Wide: the prompt, the cast bar over
    the mechanic, then the casts coming up. Phone: the prompt over the arena, the play bar under
    it, then the cast bar over the mechanic. The run keeps the cast bar over the prompt.
  - The casts coming up (CastList) look like WoW Midnight's boss ability timeline, by the owner's
    choice, but rise to a now mark at the top instead of falling to the bottom: a line, each cast a
    square in its category's colour with its seconds inside and its name beside it, after its
    category icons, ticks at 5, 10
    and 20 seconds, and a bigger square in the last 5 seconds. Before that it was a list moving
    toward a now line: the gaps show the time between casts, close casts are pushed apart so names never
    overlap, the last 6 seconds are bold, and a cast fades above the line for 2 seconds. shadcn/ui
    has no timeline, and its ScrollArea is for content you scroll yourself, so the list is our
    own; ScrollArea holds the mechanic where it can run long. Narrow screens: the cast bar and the
    mechanic first, then the prompt, the arena and its play bar, then the list; a phone leaves
    the list out.
  - The player has no prompt of its own (owner's choice): the mechanic's step box shows the
    question and, under it, "Correct move:" with the answer, where the prompt used to repeat the
    answer in a box of its own. The run keeps its prompt, the live question.
  - The play bar sits directly on top of the casts coming up, on every screen (owner's choice): the
    clock and the list that runs on it belong together. The arena stands alone in its column, so
    it gets the room the bar took. The list lost its "Coming up" line (the play bar shows the time
    and the speed), and its now mark sits lower, 56 px from the top, with the line running on 40 px above it.
  - The player's side column touches the arena (owner's choice): on a wide screen the play bar
    and the casts coming up (and, below xl, the mechanic too) sit directly against the floor's right
    edge, from its top to its bottom, so they read as part of the arena. `ArenaFrame` places this
    `beside` column by the floor's edges in the picture (`ARENA_VIEW`), as shares of the frame, so
    it fits at any size; the frame keeps room on its right for it. The cast line runs on a little
    above the now mark, and a cast that went off fades out as it rises past the mark.
  - On an extra-wide screen the mechanic's column touches the arena too (owner's choice): it sits
    against the floor's left edge (`ArenaFrame`'s `before` column), from the floor's top to its
    bottom, so the arena and its two columns read as one piece in the middle of the page.
  - On a screen taller than the arena, the side columns of Practice, the full fight and Learn start at
    the floor's top and run on down to the bottom of the screen, so a list or an answer is not cut
    off at the floor (owner's choice, November 23; `tallSides` on `ArenaFrame`). They are never
    shorter than the floor. Learn's column grows with what it holds instead (`growSides`). The
    columns share the picture's grid cell, so a column longer than the picture makes the page
    longer, and they are placed in container units (cqw), so they stay put however tall it gets.
  - The player has two layouts, never a mix (owner's choice: the columns sit either both beside the
    arena or above and below it). Wide (lg, 1024 px and up): the mechanic against the floor on the
    left, the play bar over the casts coming up on the right. Narrower: one column, the cast bar
    over the arena, then the play bar, the casts coming up, sideways (`CastStrip`), and the
    mechanic under it (issue 375: see "Everywhere"). The sideways line is CastList lying down: the casts slide left to a
    now mark, their names wrapped under their squares, so a phone keeps the casts coming up.
    Close casts on the strip (owner's choice, issue 184): a cast that went off keeps its room
    and gives it up as it fades, so the next one slides in and never jumps onto it, and it hides
    its name, leaving only its fading square on the now mark. The Cast and Hit key sits under the
    strip, where it covers no tick.
    `ArenaFrame`'s `over` and `under` line the column up with the floor's sides. In one column the
    arena keeps its full size (`fill`: up to 720 px, or the screen's width) and the page scrolls, as
    on a phone (owner's choice): it does not shrink to make room for the mechanic and the bars. The owner turned down the mix (the
    mechanic on the left, the bars under the arena) as looking wrong. The three columns start at
    1024 px, not 1280: there the arena is larger beside its columns (528 px at 1209 x 732, a screen
    at 150% zoom).
  - The run looks like the player (owner's choice): the same layouts, with the run's pieces in the
    player's places. Wide: the cast bar over the prompt against the floor on the left, the run's
    bar (progress, Pause, Quit) in the play bar's look over the casts coming up on the right.
    Narrower: the cast bar and the prompt over the arena, the run's bar and the sideways casts
    under it. The run shows the casts coming up too: their names only, like cactbot's timeline in
    the game, never where to stand.
  - The casts coming up show two kinds of line apart (owner's choice, over showing the hits only).
    Every line is a cactbot time; some are the boss's own cast (its cast bar ends and a mechanic
    starts, such as "Assault Evolved"), the rest are hits (damage goes off, such as "Assault
    Evolved 1"). A cast is a dashed, outlined square with its name in plain text; a hit is a filled
    square with its name in bold; a small key says Cast and Hit. Which lines are casts comes from
    BossMod: the abilities it lists as "Boss->self, N s cast, single-target", matched by the
    ability id on each cactbot line (`BOSS_CAST` in `src/data/fights/m11s/fight/lines.ts`). A Cometite puddle's
    "drops" line is the start of its cast, so it counts as a cast too.
  - When a hit crosses the now mark in a playing fight, the mark flashes in the hit's category
    colour (it glows and grows for 0.6 s) and the hit's square pops (owner's idea: show that it went
    off). A boss's cast stays quiet, and a seek or a jump shows nothing (`hitsGoneOff`). With
    reduced motion the mark only glows. The Web Animations API runs it from the frame loop.
  - `useFitToScreen` measures again when the web fonts have loaded: they can push the arena down a
    pixel or two after the first measure, and the page then scrolled.
  - November 21: the owner asked that every change be checked against the official best
    practices of its framework or language (React, Tailwind CSS, shadcn/ui, TypeScript and the
    test tools), so a developer who knows them finds their way at once. CLAUDE.md lists what
    each check looks at. The first check moved the page width into a `PageContainer` component
    (Tailwind advises a component over a string of classes), put the arena styles in the
    "components" cascade layer, and turned a function that returned JSX into a component.
- Issue #11 (done, November 22): one step from a clone to a working set-up, for the owner and
  for other contributors, on Windows, macOS and Linux. The owner chose:
  - git and Node.js 24 are the only tools to install first. Then `npm run setup` (plain Node.js,
    `scripts/setup.mjs`) checks the Node.js version, runs `npm ci`, installs the Playwright
    browsers and runs the type check and the tests. `devEngines` in `package.json` makes npm
    refuse another Node.js major version. Cloudflare and CI read `.node-version` (24).
  - No dev container: it needs Docker (WSL2 on Windows), and the AI tools and worktrees the owner
    uses run on the computer itself. It can come later, only for Codespaces.
  - No mise: the owner removed `mise.toml`. It only unset a work account's token and git
    identity variables on one computer. The publish script clears the tokens itself, and
    `git var GIT_AUTHOR_IDENT` shows when an environment variable wins over the git config.
  - The setup shows the commit identity but never sets it, because a contributor has their own.
  - The GitHub CLI is optional: the setup gives a hint when it is missing or signed out. Only
    publishing needs it, and a pull request needs only git.
  - The publish and wait-deploy scripts moved from `sh` to Node.js (`npm run publish`,
    `npm run wait-deploy`), so they run in PowerShell with no Git Bash step.
  - `npm run publish -- main` puts the branch on `main` from its own worktree. The owner chose
    this after a publish from the main checkout clashed with another session working there.
- Party slots (#13, done; now roles, with a job type for the old "role": #444, #447). A slot has two parts, the light party (1 or 2) and the role (Tank,
  Healer, Melee, Ranged). Casters count as Ranged. The header shows both parts. The light party control is "Group", with 1 and 2, as on wtfdig. Since November 23 each switch sits in its own box, a fieldset with "Role" or "Group" set into its top border in 12 px text (owner's choices, over smaller labels above the switch, which were hard to read). The buttons are 24 px, with a small gap so each keeps its rounded corners, and the box is a little taller than the tabs (41 px against 36 px). So the switch fits beside the tab button on a phone; it sits on the right. The owner chose
  to show every role now: a role with no drills yet is greyed out, and pointing at it, focusing
  it or tapping it shows "not yet available". Saved settings and links keep the short names
  (H1, H2). `ROLES` in `src/lib/party.ts` marks which roles are ready.

## What the reviews say must not change

- The Home "Start Here" cards, in learning order.
- The Learn picture with the answer drawn on it. A player who skips the text still gets the
  answer from the picture.
- Practice's Show Me with the blue "Go here" area. It teaches before it tests.
- "Watch the Correct Moves". The new-player tests liked it best.

## Ideas the owner rejected or declined

Do not propose these again unless the owner brings them up.

- A one-line explainer of H1 and H2 next to the job type switch, and moving the strat names out of the
  header. Declined twice after usability tests.
- A big red facing arrow on the boss. It looks too different from the game. Keep the small arrow on
  his ring, and let the HUD point at it.
- A page wider than 1160 px on big screens. The Practice map grows with the window height instead.
- A long "Go to question" drop-down on Learn and Timeline. Back, Next and chips replaced it.
- White "clear slices" between protean cones. The floor got lighter instead (`--sand` #F8F2E6).
- A flat layer for attacks. Each attack has its own fill, and overlaps get darker.
- A role name (H1, H2) on the green answer area. The tag says "Correct spot", because the moving
  marker already shows your role.
- An order control for weak spots. The static always uses fight order.
- Sound cues. Offered, not built.
- Old links. The site was new, so old link formats do not have to keep working.
- Go as the language. The site is TypeScript with Vite.
- Answering on the arena with the keyboard alone (issue #520), such as arrow keys that move a
  marker or a list of named spots. The owner declined it in December 2026: out of scope for
  this site. Choosing a spot on the arena is a pointing task, as in the game.
  This does not meet WCAG 2.1.1 (Keyboard) for the arena itself; every button around it (Show
  Me, Reset, the prompt bar, Watch's keys) still works from the keyboard. `Arena.tsx` says so
  where it takes the click.

## Screens

- Mechanic text is short lines in a list, not a paragraph (owner's choice, issue #58): the setup,
  the rule, a step's answer, a Learn card's explanation and the timeline's "what you do". Each line holds one step
  or fact, 16 words at most (a test checks it). A setup whose steps happen in order is numbered
  (`Scene.ordered`); everything else is bulleted.
- The setup always shows in full. It does not fold after the first answer, and it has no More or
  Less (owner's choice: the player must see every step at a glance, with no click). This replaces
  the Collapsible from issue #29.
- Mechanic names are in Title Case everywhere, on the icons and in the text (owner's choice, issue #110
  #58). The rule is in `docs/vocabulary.md`.
- One idea has one phrase on screen (owner's choices, issue #58). The list is in `docs/vocabulary.md`. The owner chose "under the boss" and "max melee" as the only hitbox words, "light party
  1/2" over G1/G2 and "static", "soaked" for towers, "Supports (tanks and healers)" explained on
  first use, "light party stack" for the sword and "pair stack" for Four-way Fireball. The header
  switch is now "Light Party", not "Group".
- Your role is your one of the eight, such as H1 (owner, December 8, issue #444). It is made of
  two parts with their own switches in the header: the job type (Tank, Healer, Melee, Ranged) and
  the light party (1, 2). The first switch was labelled "Role", and Home said "Change it with the
  Light Party switch", so new players looked for their role in the wrong switch. Raid guides use
  "role" for the eight (Materia Raiding's "Raid Roles", wtfdig's "Role (H2)"). The owner chose
  "Job Type" for the job type's part, over Type, Job, Class, "I play" and Party Role, and kept the
  two parts over one switch of eight buttons. Both parts sit in one box named "Role" (owner's
  choice, over "Role Selector"), with "Role" set into its top border, then the job type, a thin
  line, and the light party. The owner turned down showing the role they make (H1) in the box:
  "= H1" at the end, a badge on the top border (too tall), and a badge at the end (it read as a
  third light party button). "Role" on the left of the box, one row high, was tried too; the
  owner chose the name on the top border. Home no longer names your role or how to change it (owner's
  choice). The code uses the same words since issue #447 (owner's choice: `Role` for the eight,
  `JobType` for the job type, renamed with TypeScript's own rename through ts-morph). Saved
  roles reset once: the store moved from "raid-drills-slot" to "raid-drills-role" with no
  carry-over (owner's choice). A component's prop for your own role is `you`, since JSX reads
  `role=` as the ARIA attribute.
- The Correct and Not there card after a step shows the correct move as a list. It does not repeat
  the step's question: the prompt bar has just asked it.

### Learn

- A timeline card and a mechanic card put the question, the answers and Lock In in the same place,
  with the same look, at every width (owner's choice, December 8, issue #463). Only the picture
  differs: the arena, or the timeline list. Before, going from one kind to the other was jarring:
  at 1280 x 800 a timeline card's question sat in a full-width bar at y 280 with its answers in an
  825 px column, a mechanic card's in a 320 px column at y 304; at 375 x 812 a mechanic card's
  question sat 32 px lower. `e2e/layout.spec.ts` checks both kinds at both sizes.
  - On a wide screen every card has Practice's layout (owner's choice): the question and the
    answers in a 20rem column against the arena's floor, lined up with its top, so the arena takes
    the height the question took above it. A timeline card puts its list where the floor is, in a
    box the arena's size (owner's choice over giving mechanic cards the timeline card's full-width
    bar).
  - Nothing in a Learn card scrolls inside itself (owner's choice, December 10, issue #466). A long
    column (the rule, the correct answer with its explanation, your pick) or a long timeline list
    grows down the page, and the page scrolls. Only the bottom grows: the question, the first
    answer and Lock In stay where #463 put them. Before, the column sat in a box cut off at the
    bottom of the screen and scrolled inside it: at 1280 x 800, 75 of 102 cards did after Lock In
    (r-24: 510 px of content in a 242 px box). `ArenaFrame`'s `growSides` makes its side columns
    grow, and `e2e/layout.spec.ts` checks the longest timeline and mechanic cards at both sizes.
  - The line over the card ("Phase 1: Trophy Weapons · 0:18 · Card 4 of 102") has its own row
    below lg, over Back and Next, so a long phase name does not push the card down. A timeline
    card shows its phase, the phase of the ability nearest its time (`phaseNear`), not
    "Timeline" (owner's choice): its question already says "What comes next?".
- Below that, the question comes first and the picture beside the answers (md and up, the same
  columns on both kinds), or under
  them on a phone, a timeline card's list too (owner's choice, December 8, issue #437). This
  replaces "the picture beside or above": with the picture above, a phone (375 x 812) opened a
  card with every answer below the screen. Now the question and every answer are on the screen
  when a card opens (the tallest card, Void Stardust's sprint, ends at y 792).
  - On a phone a pick that shows on the picture scrolls the picture into view, only as far as it
    needs (owner's choice, over a page that stays still): the prompt bar with Lock In, every
    answer and the whole picture with the pick fit on the screen together.
- The deck holds the mechanic cards and the timeline cards together (owner's choice, December 8,
  issue #442, over a switch between two decks and over timeline chips at the end): the mechanic
  cards in fight order, and each timeline card between them by its time, after the mechanic cards
  of the same time, since it asks what comes after them (`learnDeck`). A timeline card sits in the
  chip of the mechanic card before it. M11S's deck starts with a timeline card: "Crown of Arcadia
  (0:11) just happened" comes before Raw Steel Trophy at 0:18.
- Every Learn card asks you to pick, then Lock In, the timeline cards too (issue #442, settles
  #438). Scores stay by card id, so a player's saved timeline scores carried over with no change.
- Pick an answer (click or a number key) to preview it in blue on the picture, then Lock In (or
  Enter). The preview also draws the attack that the answer assumes, because the quiz tests what
  the boss does, not only where you stand.
- After an answer, the correct answer holds its explanation, and an incorrect pick gets a "Your pick" tag.
  The other answers fold away, with the numbers of the two that stay (owner's choice, December 8,
  issue #432, over scrolling to the correct answer instead of your pick and over keeping them
  faded): beside a wide screen's arena the quick round's column can be under 200 px tall, and
  with all four answers the correct answer's name was hidden on 5 of 12 cards.
- Cards whose answer is your own spot show your role marker on the answer picture.
- Back, Next and one chip per mechanic (`LEARN_GROUPS`, built in `src/data/fights/m11s/cards/learn/index.ts`
  from the area files, so each card is in exactly one chip; a test checks it too).
- One prompt bar on every tab that asks something (owner's choice, November 23, "Option A"): Learn,
  Challenge's quick round and Practice share `PromptBar`. It holds the question (with
  Practice's step count), Lock In, and after the answer Next. The owner wanted navigation the same
  on every tab, and the eye drawn to what changed, at every width.
  - On a wide screen it sits at the top of the column beside the arena, where Practice had its bar.
    On a narrow screen it sits over the picture and sticks to the top of the screen while you
    scroll (`StickyBar`; the header scrolls away there). The run's prompt sticks the same way.
  - In Practice and the run, the arena sticks under the prompt bar on a narrow screen, as one
    block (`ArenaFrame`'s `bar`), and the bar, the list and the mechanic scroll up behind it (issue
    435). Before, the bar stuck alone and covered the floor's top whenever the page scrolled past
    the arena's top: up to 65 px of it at 375 x 812, where a north spot or a tower can be. The run
    keeps the scroll of the Challenge page you started it from, so it could start that way. The
    block sticks only when it leaves 120 px of the screen under it (`UNDER_ROOM`); on a phone on
    its side it does not fit, and only the bar sticks, so the whole arena can still be scrolled
    into view. Watch has no sticky bar. `e2e/layout.spec.ts` checks the floor at 375 x 812.
  - On a narrow screen Practice puts the mechanic's name over the prompt bar, on one line cut short
    when long, and it sticks with the bar (owner's choice, December 8). The mechanic's text comes
    after the arena and the list there, so the question showed with no name in view: at 375 x 812
    the name started at 962 px. The owner chose this over moving the text up under the arena. The
    line is one height for every mechanic, so the arena stays still (28 px lower than before). On
    a wide screen the text sits under the prompt already, so the line is hidden.
  - After the answer the bar turns green or red with a check or a cross and says how it went
    ("Correct.", "Not this one.", "Froze: the time ran out."), where the eye already is. The bar,
    the rule and the correct answer glow once in celery (`animate-attention`; not with reduced
    motion).
  - The rule comes right under the bar on a wide screen and just over the answers on a narrow
    one. After the answer the rule, then the correct answer with its explanation, then an
    incorrect pick scroll the page into view, each only as far as it needs. Your pick stays in full view with its tag; the
    correct answer shows as much as still fits, at least its name and "Correct answer.".
    Before, the rule came after the answers and was often off the screen, so players did not
    know it was there (owner's report).
  - This replaced the bar fixed to the bottom of a phone screen (Lock In and Next), which moved
    the button from the top on a wide screen to the bottom on a phone. Lock In is now "Lock In".

### Learn: the timeline cards

These were the Timeline tab until December 8 (issue #442).

- The picture is a cactbot-style list. The coming names show "? ? ?" until you answer, with the
  line "Coming up: the names show after you answer." A strip shows P1 to P4 and where you are.
- A row is a raidwide when any of its abilities is raid damage, not only its first (issue #199,
  owner's choices, November 27). Two rows start with the boss's cast and hit later: Dance of
  Domination Trophy (its hits) and Ecliptic Stampede (Mammoth Meteor x2).
  - The answer is the row's name; the explanation names the hit ("Its raidwide is the ...").
  - Just after such a row's cast, its own raidwide is the next one.
  - A second card, `h-<row>`, asks what comes after that raidwide, at its last hit. Without it,
    no card asks for the last Crown of Arcadia. The picture counts down from the card's time.
- The incorrect answers are random rows of the timeline. A row whose name points back to an
  earlier row ("the other weapon", "second set", "second time") is not offered before that
  earlier row has happened, because the name gives it away (the row's `after`, which
  `canOffer` in `src/lib/timelineCard.ts` reads).
- The phase on a card is the phase of the ability nearest the card's time. The timeline's times
  are rounded, so Orbital Omen (4:26) was shown in Phase 1 before.

### Practice

- The map is the main thing on the screen. It grows until the whole arena fits in the window
  height, but it is never smaller than 420 px.
- The mechanics are in a list beside the arena (owner's choice, over a line with a now mark that
  you drag to pick a mechanic): each at its first time, under its phase, with a square on a line,
  in the look of the full fight's casts coming up. A click opens the mechanic; the one on screen is
  marked in celery. The list does not move when you click a mechanic you can see, so it stays
  under your pointer; a mechanic out of view (a new page, Next mechanic) is scrolled into view,
  inside the list, never the page. You scroll it, or drag it with the mouse.
- Every phase shows before you scroll the list (owner's choice, December 8, issue #446, over a
  fade alone or the phase buttons alone): beside the arena, a row of phase buttons over it, P1 to
  P4, scrolls the list (never the page) to that phase's heading and marks the phase at its top in
  celery; and the list's bottom fades while more is below. A list of one phase has no buttons. At
  1280 x 800 the list shows Phase 1 and part of Phase 2, so without them a player looking for
  Phase 4 thought it missing. Sideways, on a narrow screen, the list has neither.
- The list and the full fight's casts coming up are two components (owner's choice): they look alike,
  but one follows the fight clock and the other picks a mechanic. One component with a switch
  between the two had props that worked in only one mode. They share the square (`CastSquare`)
  and the drag (`useLineDrag`). A filter by ability category was dropped with the one component,
  because neither needs it.
- Each Practice mechanic has a kind (`Drill.kind`): what you do in it. Its square in the list
  shows the kind's icon, and the mechanic's panel names it. The owner chose the kinds and the icons
  with Claude:
  - The kind is the one your job type plays (owner, December 8, issue #433): a job type whose own
    move is another kind has its own (`Drill.kindFor`; `kindsOf`, `soakOf` and `soakedByOf` read it for your
    role). A mechanic that shows several kinds keeps them all when listing only yours would give
    away the move: Practice tests you, so the icon never tells you what to do.
  - The kind a player reads is "Towers", not "Tower" (owner, December 12, issue #553). A tower
    only one job type soaks is a role tower in the code (`roleTower`), with that job type as
    its option (`Drill.soakedBy`): the screen names it after the job type, "Tank Tower" for the
    tanks (`kindInfo`). The Knockback Tower kind is unchanged until the library has a knockback
    builder.
  - The icons follow rules (the owner's): a ring is a spot, a tower a column standing in its
    ring, a filled dot a player (in the highlight colour, like the number of players: owner's choice), chevrons a hit from the boss, arrows a move you make, a burst and a
    wide hollow arrow a knockback, a row of dots players lined up (a line stack; a wild charge puts
    the tank's shield first), a shield a tank, a clock timing. The full
    list, with how to draw a new icon, is at the top of src/components/icons.tsx.
  - The owner chose several icons from a generated sheet of extra mechanic icons, redrawn in
    lucide's line style: a bait is a player in a crosshair (you are the target), and a puddle drop
    sequence is three puddles with the curved arrow of the player walking on. A knockback got a
    rule of its own (owner's choice), since neither an arrow (your own move) nor chevrons (a hit)
    said it: a burst at the top left, a wide arrow down to the player at the bottom right. A tower
    is a wide column in its ring, with room for the number of players who soak it (each mechanic
    gives it, Drill.soak). A knockback tower is a wide, hollow arrow, its head curved and its barbs
    swept back, bursting up out of the ring, with the number inside (the owner turned down a splash
    of lines, chevrons out of the ring, and burst lines beside the tower). A mechanic's icon fills
    24 of its square's 28 pixels, so it reads larger. A
    tank buster is a player behind a shield; a shared tank buster puts the stack's number 2 in the
    shield, a little smaller, since the shield's middle is narrower. The owner turned down the
    sheet's tether (no drill needs it), its hide behind cover (the fight has no hide kind), and its safe
    side. A tank tower came later (owner's choice): a tower shaped like the tank buster's shield,
    its tip in the ring, with the soak number inside.
  - Chains (Break Your Chains), tank buster, shared tank buster and tank tower are kinds with no drill yet, like Tower: the
    owner wants them ready for later roles. Arena Split's tethers stretch, but its first towers stay
    knockback towers, because you click a tower there.
  - Pair tether is a kind with no drill yet too (owner's choice): two tethered players stay close
    while they move. Its icon is the inverse of the Chains icon (owner's choice): the same two
    players on a tether, with the line above them as two arrows pointing in.
  - Stacks share one icon, four arrows from the corners coming together, with the number of
    players in the middle, in Source Sans 3 bold (Saira Condensed's R looked like an A) and its own
    colour, so it stands out from the arrows: bright amber on the dark square in light mode, deep
    orange on the pale square in dark mode (owner's choice): 2 for a pair stack (Dance of Domination,
    Four-way Fireball), 4 for a light party stack, R for a role stack, where the job types decide who
    stacks with whom (Raw Steel: scythe). "Role Stack" keeps the game's own name; its meaning says
    "job type" (owner, December 8). A party stack, the whole party, has no number.
  - A line stack (Two-way Fireball) is its own kind. A wild charge is a line stack where the
    first in line takes far more damage, so a tank or a rock stands in front (owner's words);
    every Meteorain stack is one. The fight has no hide kind.
- Practice has the layout of Watch's player (owner's choice), so the two tabs look and feel the
  same. A wide screen: the prompt over the mechanic on the left of the arena, and a bar (which
  mechanic, Watch in the Fight, New Pattern) over the list of mechanics on its right. Both sides are 20rem wide, so
  the prompt and its buttons fit, on Practice, Watch and Challenge alike (owner's choice). A narrow screen: the same in one
  column, the prompt over the arena, then the bar, the list, sideways, and the mechanic under it
  (issue 375: see "Everywhere"). It
  has no timer (owner's choice, after a timer for each mechanic was discussed): Practice is where
  you learn a mechanic with no clock, and Challenge is the timed tab.
- Show Me draws the correct spot in blue with the tag "Go here", shows the answer text in the bar and
  the rule in the panel. A try with Show Me does not count in the score.
- Reset (start the same pattern again) is always in the prompt bar on the left, as an icon button
  with a tooltip (owner's choice); after a mechanic, Next mechanic sits beside it, as an icon too.
  The bar over the list of mechanics has no Again: one restart button, in one place.
- The step chips (owner's rule for the whole app): while the site tests you, you go forward only;
  in review, a chip takes you to a step. A chip that is a button looks like Learn's chips (round);
  a chip that only shows progress is a badge.
  - During a try the chips are badges: a check, a cross, the step you are on. Nothing jumps. Show
    me covers the step you are on, and Watch the Correct Moves covers the whole mechanic.
  - After the try they are buttons. A click, or the arrow keys, shows that step: the arena as it
    was (the boss, the puddles down, your click, the green area), its answer under the chips, and
    "Step 2/4, Not there" in the bar. The step shown has a ring, apart from its check or cross.
  - Try From Here, in the bar, answers the step shown and the ones after it again; the answers
    before it stay. It does not count in the score, as with Show Me (the app's choice: the first
    try already counted). A mechanic with one step has no chips, so no Try From Here.
  - Reset keeps one meaning: start the whole mechanic again.
  - The answer card sits under the chips, over the rule, so the step you review and its answer
    are together.

### Challenge: the addresses

- The quick round and the run each have their own address, `/challenge/quick` and
  `/challenge/run` (owner, December 8, issue #439). Before, both stayed on `/challenge`: a
  reload dropped you on the start, and Back left Challenge.
- Back, during either, goes to Challenge's start. Quit does the same (the run's Quit shows the
  score so far, when you answered).
- A reload starts a new round of the same kind: the answers so far are lost, since both are
  scored. The address holds no fight code (owner's choice): the run's fight lives in the page.
  A run that Watch's "Run This Fight" opened starts the same fight again, until Run Again.
- The run's score is on `/challenge/run` too. Its "Watch the Correct Moves" takes the score's
  place in the history, so Back from Watch goes to Challenge's start, not to a new run.

### Challenge: the quick round

- 12 timed questions from Learn, its mechanic and timeline cards. One click per answer, no
  preview: the quick round trains fast choices, so it has no Lock In.
- Quit, beside "Card 1 of 12", goes back to the start. The answers so far stay in your scores.
- When the time runs out, you froze: the card says "Froze: the time ran out.", as the setup and
  the counts say. The run keeps "Too slow" for a hit you did not answer in time.
- On a phone the answers come before the picture, so all of them are on screen at the start of
  the timer. The quick round uses Learn's card, so it shares Learn's layout and its scrolls
  after the answer (issues #432 and #437).

### Challenge: the run (scored)

- A 3-2-1 with the mechanic's name comes before each mechanic. It runs on the fight clock, so Pause
  stops it.
- The quiet time between mechanics is skipped: the run goes to 3 seconds before the next one.
- After your last click on a mechanic, its last hit lands at once and the result shows for 2
  seconds.
- After each answer, the result and the green area show for 1.2 seconds. Then the green area
  clears, so it is not taken for the answer to the next step.
- The end screen shows the score and links to Practice each missed mechanic. Quit shows the score
  so far.
- The option "Stop at each new mechanic, so I can look first" waits at each new mechanic until you
  press Go.
- One clock while a step is asked (owner's choice, issue 431, changed after a try on the live
  site): the run's cast bar is the time to click. It names the hit the step is scored at, fills
  toward it with the countdown ring, and says "4.4 s to click", so the bar ends when the time to
  click does. On the boss's own cast it told you to click too soon: in half the steps of M11S
  that cast ends 1 to 12 seconds before the hit. A number in the prompt beside the bar did not
  work: the eye follows the bar. The prompt shows no time; paused, its badge says which step it
  is ("1/3"). The casts coming up keep their seconds, and the ring has no number. Watch's cast
  bar stays the boss's casts.
- Between mechanics the two lines say what they name (owner's choice, issue 434): the cast bar
  "Next cast: Trophy Weapons", the prompt "Next mechanic: Void Stardust into the Second Weapons".
  Neither counts the seconds: the run skips the quiet time, and the 3-2-1 counts the last ones.
- A hit's name and a result over the arena fade by themselves, and go at the latest when the
  mechanic they came in leaves the arena, so they never stay into the next one.

### Watch: Watch the Correct Moves (the player)

- The Watch tab (owner, December 8, issue #442). It was a button inside Pressure (now Challenge). `/watch` opens
  the player at once on a new fight with your saved picks, playing: no start card (owner's
  decision). Its address is `/watch/<code>[/<picks>][?t=<seconds>]`. Old `/pressure/...` and
  `/timeline/...` links open Home (owner: no redirects while the app is in active development).
- Watch has no Quit or Back of its own (owner, December 8, issue #439): it is a tab, so you leave
  it by the tabs, and its controls stay as they are.
- Challenge's start has no Watch button (owner's choice). The run's score screen keeps "Watch the
  Correct Moves", which opens the fight you just ran on Watch, and Watch's end screen keeps "Run
  This Fight", which opens it as a run on Challenge (in the router's state, `RunRequest`).
- Practice's "Watch in the Fight", in the bar over the list of mechanics, opens the mechanic on
  Watch in one click, paused where it shows on the arena (`FightSeg.from`), in a fight that has
  it (`mechanicLink`): your saved picks when they bring it, or else your picks with one pick
  changed. A Ranged tester's random fight once left out the mechanic they had just practiced
  (Ecliptic Stampede: Puddles), so a fight from your picks alone was not enough. It builds up to
  about 60 fights on a click, about 75 ms on a laptop at worst.
- Its icon is a play button in a circle (`WatchTabIcon`, lucide `CirclePlay`; owner's choice).
- A replay. A marker with your role runs the correct spots. You do not click answers.
- The HUD gives the correct move (the step's answer text), and nothing turns red.
- You do not click in the player, so its step box drops "Click" from the question: "Click where
  the party stacks." shows as "Where the party stacks." (`watchQuestion` in `src/lib/fight/prompt.ts`).
- Each mechanic's tick under the slider is a 12 x 16 px target. The ticks can be 4 px apart, so a
  wider target would cover the next one.
- Under the ticks, the mechanic's row (owner's choice, issue 422): the name of the mechanic on the
  arena ("Between mechanics" between them), with Previous Mechanic and Next Mechanic buttons on
  each side, like Learn's Back and Next. A tick's name shows only to a pointer, and close ticks
  leave 2 to 5 px of each to click, so the row names and reaches every mechanic, by touch too.
  Turned down: ticks that merge into one target with a chooser of names.
- A crowd mechanic (one you do not play, `Fight.crowd`) is a mechanic on the clock too (owner,
  issue 487): it has a tick, the mechanic's row and Enter stop at it, and the panel and the prompt
  name it and say "You do not resolve this mechanic." (the owner's wording), with no step. The
  run plays it out and its prompt names it as the next mechanic, since a player needs to know
  that they do nothing there; it scores nothing. `mechanicsOf` in `src/lib/fight/clock.ts` lists
  them; a crowd mechanic at the same time as one you play is left out (the OT's first Great
  Wall of Fire).
- Click the map, or press Space, to pause or play. A "Paused" badge shows above the map.
- The play bar (play, slider, speeds, Settings) sticks to the bottom of the screen while the arena
  is in view. Settings holds only the fight pattern picks.
- The casts coming up move the fight clock too (owner's choices), next to the slider, which stays:
  - Click a cast (or Tab to it and press Enter) to go 3 seconds before it, paused, so you see it
    come and go off (`CAST_GO_LEAD`, the app's choice).
  - Drag the line to move the clock, like scrubbing a video: up (or left on the sideways strip)
    moves it on, the way the casts go. The clock waits while you hold it and plays on after if it
    was playing. A press counts as a drag after 4 pixels; less is a click.
  - While you drag, the casts that went off stay in view as far back as the line goes above (or
    before) the now mark, so you can drag back to them. Let go, and they fade as before.
  - The mouse wheel over the line moves the clock too (owner's choice): down moves it on, about
    3 seconds a step (`WHEEL_SPEED`), and the page does not scroll under it.
  - On a phone only a sideways drag on the strip moves the clock; an up and down swipe still
    scrolls the page (`touch-pan-y`).
  - The run has none of this: it is scored, so it stays on the clock.
- The green answer area has no "Correct spot" tag here.
- The step chips are always buttons here, since the player tests nothing. A click goes to that
  step, paused, 3 seconds before its correct move (`CAST_GO_LEAD`, as for a cast), but not before
  the step is asked, so you land on that step (`stepGoTime`). The step asked has a ring.

### Home and Cheat Sheet

- Home: "Start Here" cards in learning order: 1 Watch, 2 Learn, 3 Practice, 4 Challenge, then the
  Cheat Sheet (owner, December 8, issue #442). Watch's line says to start there. The top picture is the answer picture of the Learn
  card `k-raw-first` (on a phone, a 110 px strip from the boss to the party stack). The owner's
  character picture is in About Me with a wide crop of the face, the card and both arms.
- Home on a phone stays as it is (owner, December 8, issue #445). On 375 x 812 the banner ends
  at y=711 and the Watch card starts at y=827, below the first screen; the four new players of
  the findability rerun found no lead on it. The owner declined a "Start with Watch" button in
  the banner (y=542), the Start Here cards above the banner on a phone (Watch card at y=265) and
  a banner with no picture on a phone (Watch card at y=679): each fight's own page will open
  Watch once a second fight comes (see "More than one fight"), so that is where Watch comes first.
- Home's Start Here cards (owner, 2026-12-01, issue #295): each card has the banner's gradient,
  lighter, and its tab's icon, large and faint, at the top right (`LearnTabIcon` and the others in
  `icons.tsx`): a play button, a question bubble, footprints, crossed swords and a clipboard list. A new
  player tells the cards apart before reading them. The cards show no count of questions or
  mechanics, since it differs from fight to fight. The owner looked at and declined: a mini
  picture above each card's text, the icons large in a tile, a faint arena floor with waymarks,
  drawn party formations around the boss, faded Learn pictures, and a faded sketch of each tab
  across the card (live for a day, then replaced by the icons).
- Home's purpose lines (owner, 2026-11-25, issue #140): the site is for practicing fights you
  already studied in guides and videos, without being in the game. It does not introduce a fight,
  and the purpose names no fight, since the site covers more than one. Under the heading: the
  purpose, "read the guide and watch a video first", and that spots follow the wtfdig strat named
  at the top, with the roles that have drills ("Healers only for now", from the job type switch). The
  footer on every page repeats the purpose, since a shared link often opens a tab, and says "A fan
  site. Not affiliated with Square Enix."
- Cheat Sheet: first every mechanic in fight order, by phase, as cards: its time, a Learn answer
  picture for your role, its Learn cards' rules and a link to Learn. One card per row (owner's
  choice, after four, three and two per row): from tablet width the text sits beside a big
  picture (576 px at 1280 px), on a phone under it. Under the rules, "As H1:" gives each Learn
  answer that differs between H1 and H2 (owner's choice: short rules plus your own answer). Then
  links to train it: Learn, each Practice drill, and the timeline card whose answer is this
  mechanic ("What Comes Next", in Learn). No Watch link yet: `mechanicLink` could give one per
  drill now, but it builds fights, so the sheet would need it on a click; not asked for.
  The page is long, so once you scroll to Phase 1, buttons sit in the bottom right corner: "↑"
  the section before the one you are in, "↓" the next one, and "↑ Top" (owner's ask). The
  sections are Phase 1 to 4, Panic Reset and Timeline. Sources and Your progress are not stops:
  they are short and end the page, so their headings never scroll up to the top. At the top of
  the page, one button per section jumps to it: the phases, Panic Reset, Timeline, Sources and
  Your progress (owner's ask). The buttons at the top jump at once; the corner buttons scroll
  smoothly (owner's ask), or jump when the system asks for reduced motion. Then the panic reset,
  your timeline, the sources and
  your progress.

### Everywhere

- On a phone the arena stays still from one step and mechanic to the next (owner's choice, issue
  375, December 6). Measured at 375 x 812 before the change, the arena moved about 100 times in a
  Watch of the whole fight, by up to 630 px, and on every answer and step in Practice, by up to
  200 px; the run did not move. The text over the arena changed height: the mechanic's text, and
  Practice's prompt bar (1 to 7 lines). Below lg, only what keeps one height sits over the arena
  (the cast bar, the run's two-line prompt, Practice's prompt bar), and the mechanic's text goes
  under the play bar and the list (`PlayLayout`). Practice's prompt bar puts its buttons on a row
  under the text there, so the longest prompt takes 3 lines, and keeps room for 3
  (`PromptBar`'s `steady`). The owner chose this over three others: a page that scrolls itself
  to hold the arena still (it fought the browser's own scroll anchoring and rounding), a prompt
  clamped to 3 lines (it cut the end off 24 prompts), and room for 7 lines with the buttons beside
  the text (a tall, mostly empty bar). `e2e/steady.spec.ts` checks it.
- Each ability category has its own icon (`CategoryIcons`, rule 14 in `icons.tsx`), so no place
  tells the categories apart by colour alone: Raid Damage two chevrons over three players, Tank
  Damage the tank buster's shield, Positioning a map pin, Avoidable AoE a ring with an arrow out,
  Targeted AoE a crosshair, Mechanic a puzzle piece, Enrage a skull. The icon keeps its category's
  colour as a second cue (owner's choice). A row with two categories shows both icons. In the
  casts coming up the square keeps its colour and its seconds, and the icons go before the name
  (owner's pick over an icon in the square with the seconds after the name). The hit flash on the
  now mark keeps the category colour. The name of a hit over the arena draws its icon in the
  label's text colour, where some category colours would not show; dark mode lifts Enrage's dark
  red, which was lost on the dark background.
- Player marks are always the top layer (see `LAYERS` in `src/lib/layers.ts`).
- While a step's tell is the boss's facing (`Step.facing`), every player mark over the small arrow
  on his ring, or within 1 unit of it, fades to 35% (owner's choice, December 7, issue #420, over
  moving the arrow inside his ring or a HUD line alone). The tanks rest in front of him, right where
  it points, so the arrow was hidden. The marks stay the top layer, and no spot moves. Practice
  fades them in `arenaPieces`, the fight clock on each frame (`src/lib/facing.ts`). Once the step
  is answered, they show in full again.
- Each boss weapon is a small upright icon on a round badge filled with sand (the badge covers the
  middle of its line), sitting on a line drawn at the true
  angle the weapon rests at (`src/components/arena/Weapon.tsx`, one drawing for every screen). The
  owner chose this after trying detailed standing weapons, silhouettes and a cut in the floor: the
  line shows the angle, the icon says which weapon, and nothing stretches as it turns. Every icon
  sits in the middle of its line. The sword's and the axe's (a double-headed half-moon axe) line
  is straight. The scythe's line tapers from the thick butt (H1's end) to the sharp point (H2's
  end), and is as long as the green safe ring drawn when he lands on it is wide (owner's rule).
  The scythe icon is a reaper's scythe: a long, gently bent handle and a long curved blade
  that sweeps from its top and hooks down past the middle, so it does not read as a 7 (owner's
  pick over an L-shaped scythe, a blade at the bottom and a shorter blade). Each icon is drawn a little inside its badge, so a handle never runs into the line. Weapons have their own layer, over the
  waymarks they often land next to and over the boss, under the labels and the player marks. When
  he stands on a weapon, the dark icon sits on its sand badge, with a red band of his dot around
  it: his dot is wider than the badge (owner's choice, over a clear badge that left a dark icon on
  his dark dot, a light icon only on the boss, and a brighter dot). A thin sand outline round the
  icon keeps it readable over an attack. The held weapon in
  Raw Steel Trophy is its icon alone, the same size as on the floor (one scythe icon across the app), on top of his dot, with its name tag under the dot (owner's choice). A weapon's name goes out to
  the side of its line, away from the arena center; in Practice, its order number goes in toward
  the center. The axe's heads are wide, a little wider than tall, and the sword is bold: a wide
  blade, a gently bent crossguard and a round pommel (owner's choices).
- When the boss jumps onto a weapon (Practice and the full fight), the picture stays clear (owner's
  choice): the weapon he stands on loses its name tag (his ring on its icon says which one), the
  weapons he has left fade, and the "Correct spot", "Go here" and "Look Ahead" labels move
  straight out from him past his ring, so they never cover him or the weapon. A weapon on a
  waymark still covers the waymark: the owner chose to keep that.
- The boss turns smoothly to face his next target. He does not flip.
- "Look Ahead" (purple) marks a mechanic shown early and resolved later, for example the
  first weapon during Void Stardust. It is never a spot to stand on. Every line that tells you to
  spot something early starts with "Look Ahead:" (owner's choice, issue #58). It replaced "Saved
  for later", which new players did not understand.
- Below lg (1024 px) the tabs are one button with the tab you are on, in celery like a tab
  ("☰ Learn"). It opens a sheet from the left with the six tabs (`TabMenu`, shadcn's Sheet). The
  owner chose it over two rows of three, which took a quarter of a phone's screen, and over a tab
  bar at the bottom (six tabs are too many, and it would cover Learn's Lock In bar). The Role and
  Group switch sits on the button's row when it fits (a 375 px phone and up) and moves above it
  when not.
- Keyboard hints do not show on touch screens.
- Start over and New fight are buttons, not text links.
- An answer is "correct" or "incorrect", on screen and in the code, never "right" or "wrong"
  (owner's choice). "Right" means only the direction: "directly behind", not "right behind";
  "immediately", not "right away". A correct answer is green and an
  incorrect pick red, in light and dark mode alike: the answer buttons use the Button variants
  `correct` and `incorrect`, which the site added to `src/components/ui/button.tsx` the way
  shadcn/ui's customization guide shows. The outline variant's own dark-mode colours hid them.
- Scores are kept per role (owner's choice): the correct answers differ by role, so H1 and H2
  answers never mix. The quick round picks its weak cards from your role's scores, and the
  Cheat Sheet counts your role's answers. Reset erases every role.
- Every saved store (role, progress, settings) has a `version` in its persist options.
  When the saved shape changes, raise the version and say in `migrate` what happens to old data.
  While the site is in development, old data may simply be dropped.

## Engine rules first found in M11S

The shared code follows these rules for every fight. M11S was the first fight that needed them.
M11S's own facts and strat corrections are in `src/data/fights/m11s/decisions.md`.

- A Practice mechanic starts you where the mechanic before it left you (owner, 2026-12-02), not
  at the rest formation, unless the fight sends you back there. The Ecliptic fireballs start you
  in your corner, at your wait spot by the boss, or under the boss as a melee (`eclEnds`).
  Meteorain's second, third and last sets start everyone where the set before left them
  (`firstSetEnds`, `secondSetEnds`, `thirdSetEnds`). A tank's third and last sets start on the
  tether before, which the drill rolls after its own (owner, 2026-12-02: "Roll the earlier
  tether"); it rolls again if that would leave either tank in a new tether's path. The full fight
  plays those scenes without that roll. A tank's second set starts the tanks in front, where the
  first set left them.
  These start at rest, as the fight does: Raw Steel Trophy (the first mechanic), Meteorain's
  first set (8 quiet seconds after Orbital Omen) and Ecliptic Stampede (after Orbital Omen).
- A broken rock never comes back (owner, December 2, issue #310): each rock keeps the last state
  a cue or an answer gave it (`latestRocks` in `src/lib/rocks.ts`), so once a hit cracks or removes it,
  it stays that way after the answer stops showing, in the player, the run and Practice. Before,
  the rocks came back whole for 1.5 seconds after the third Shockwave.
- Where the party stands with you (owner, December 1): the players packed around your spot keep 2
  units from the wall and from each rock's edge (`OFF_WALL` in `lib/partyRoute.ts`), so their
  marks show on the floor. Where the correct area has no room for that, they stand closer, still in
  the area. In Triple Tyrannhilation the last rock's shadow in the SW corner is that small, and the
  party piles up there: the owner is fine with that.
- The safe spot in sight (the owner, issue 151): "Go here" and "Correct spot" sat on top of
  the small Arena Split areas (a tower half, the tether and marker spots), and the players'
  marks hid them. On every fight now, a zone's label goes beside its area, never on it: above,
  else below, else on the side away from the boss, else the other side, clear of the boss's
  ring and the name tags (`ZoneLabel`). The area's outline is drawn again over the players'
  marks and the waymarks (`ZoneArea`'s `edge`); your own mark stays on top. After the
  lineup answer, the other players' tether lines and Fire Breath lines are drawn faint
  (`faint` on a band); yours stay as before. The owner found the label fix enough for every
  step: no step got a new arrow or line.
- Spreads (owner, 2026-12-10, issue #485): when a spread hits, no player stands in another
  player's circle. This is one rule for every fight, in the engine, not in each fight's code:
  - A spread step says so with `Step.spread`: the circle's radius, who carries one (`on`;
    everyone when left out) and whether it is a free-for-all.
  - The players who spread with no set spot are placed by `spreadSpots` (`src/lib/spread.ts`):
    each in their first preferred spot that is open and a spread from every player placed
    before them, else the open spot nearest it. M11S's Comet uses it.
  - A free-for-all spread (`freeForAll`) has no set spots: your correct area also leaves out a
    spread around every other player, and the map draws those circles as holes (`stepZone`,
    `RuleZone.holes`). The owner asked for it as a setting that any spread can turn on. Comet
    leaves it off: any open spot away from the tanks and melee stays correct.
  - `test/data/fights/spread.test.ts` checks every spread step of every fight, for every role
    and pattern code. A player who carries no circle (the tanks on Raw Steel's axe, who stack)
    may stand with another such player, but out of every circle.
  - A rule zone now turns with the arena (`rotZone`), so a free-for-all spread works on a turned
    mechanic too.

### The moving marker (lib/route.ts)

- A knockback throws it (`Step.knock`, `THROW_TIME`): at an Arena Split tower's hit it flies
  straight away from the tower's middle, 23 yalms (BossMod), over 0.6 seconds (the app's choice),
  in Watch the Correct Moves and in the run. Then it moves on from where it landed (the owner,
  November 2026).

- It runs to the middle of each spot, never to the edge, because an edge can clip the next player.
  The sword is the exception: it stands at its best spot near the inner corner.
- It leaves a spot 0.2 seconds after the hit, starts for a new mechanic 0.5 seconds after it shows,
  and runs at 15 arena units a second.
- After 8 quiet seconds (`REST_GAP`) it goes to its spot in the rest formation (see "The whole
  party" below), unless the next mechanic has its own pre-position (`FightSeg.pre`): then it goes
  there just after the last hit. The first Void Stardust pre-positions at its first puddle, the
  second one behind the boss.
- A weapon step shows only from the boss's turn (`showOf`). Before he turns, nobody can know the
  spot.
- Every marker walks, never skips (issue #303). A run never leaves before the marker gets to
  where it starts from: one that gets to a spot late walks on from there, and a knockback throws
  it once it gets to the tower. The only moves faster than a walk are the knockbacks, at a step
  whose data has one (`Step.knock`): `test/lib/fight.test.ts` walks every marker frame by frame
  on every fight, and M11S's fightClock test lists its knockbacks. Before, a late
  marker jumped to where it would have been on time (M2 at 7:35, after Massive Meteor).
  - Orbital Omen's third spot was 0.58 seconds late for every role at a walk. The owner moved
    the spots under the boss (issue #305, see Orbital Omen in
    `src/data/fights/m11s/decisions.md`), so none is late now.
- In the run your marker goes from click to click. It never walks to its rest spot before a
  click (`Stop.straight`): a click joins the route only when you make it, so that walk would have
  started before the click, and the marker jumped when you clicked.

### The whole party (lib/partyRoute.ts, issue #217)

- The arena shows every player where they belong, not only you (owner, November 27). The plan,
  the spot of every role at every step with its source, and the owner's answers are in
  `docs/party-plan.md`. Every mechanic draws the party (the owner: "the whole party needs to show
  up in the entire fight"). The owner asked that spots come from the sources (wtfdig, the guide
  videos, cactbot and BossMod), not from questions mechanic by mechanic; spots read from a video
  are for the owner to check.
- While a step is asked, the others stand where they were for the step before. They go to the
  step's spot once you answer it, so a mark never gives the answer away. A step's `early` players
  go as soon as it is asked, when their spot gives nothing away (Comet's tanks and melee).
- On the split arena, from the second mechanic there on, the others go on from where the last
  mechanic left them, or its knockback threw them (owner, 2026-12-02, issue #303). They skip the
  mechanic's start spot, which is Practice's guess at that place: before, they walked back to
  their quadrant's corner after Massive Meteor's stack, then to their Arcadion Avalanche tower, and
  some got there after its hit. Practice keeps its start spots.
- Two other players who share a tower half, or a Flatliner spot, stand side by side inside the
  spots that throw them where they must land: the same area your own click must be in (owner,
  2026-12-02, issue #306). Before, the second one stood on a fixed ring around the first, and
  about one throw in six of the other players landed off the platforms (M1 thrown to x = -47).
  `test/lib/route.test.ts` fails when one does. A no-tether pair that
  lands at one end still sends one of them back to the other end on foot, as the strat says.
- Before a mechanic, and in the full fight's quiet stretches, everyone stands in one rest formation
  around the boss (owner, 2026-11-28, issue #223): the way the static waits between mechanics,
  collapsed on his back. Both tanks stand in front of him, side by side. The six others (healers,
  melee, ranged) stand directly behind him in max melee, in two rows of three: light party 1 on
  his left, the healers in the middle. The rows sit between his hitbox and his melee range, from
  the fight's arena sizes (`ArenaSizes.melee`, M11S's `MELEE_R`), and neighbours stand 6 units
  apart (the app's choice), so the marks overlap only a little even when he faces a diagonal. It
  replaced the app's first formation (the healers and ranged about 12 yalms out).
  - Healers and ranged do not have to stand in max melee, unless a mechanic needs them there
    (owner, 2026-12-05). The tanks and the melee do. So on a boss whose max melee band is too
    narrow for the formation's 6-unit spacing, a healer or ranged may stand a little past max
    melee: `test/lib/rest.test.ts` checks only that they stand outside his hitbox, behind him
    (the made-up test fight, hitbox 10 and max melee 18, has such a band).
    It replaced a plan to shrink the spacing to the band (issue #362, closed).
  - In Practice your own mark stands at your start too, with the others, until your first click
    (owner, 2026-11-28): the mechanic's start for your role, or your rest spot. A scene that draws
    your mark itself (your tether, your head marker, your last spot on the split arena) keeps it.
  - Your own rest spot is your role's spot in it, so it turns and moves with him. It replaced
    `HOME`, a fixed spot just south of the middle of the arena. A mechanic's own pre-position
    (a scene's `pre`) and its own start spots (the tanks' Raw Steel spots) still come first.
  - A start spot must never be another player's answer to the first step. In Ecliptic
    Stampede's puddles the other healer and the ranged used to start in their corners, which left
    only yours; now they rest, and go to their corners once you answer (owner, 2026-11-29).
    `test/data/fights/m11s/reveal.test.ts` fails when a player asked the same first question starts in their answer.
  - On the fight clock the formation stands around the boss where the last mechanic left him
    (`bossAfter`), and moves with him when cactbot's "--middle--" line sends him back to the
    middle. In the middle the formation faces the way the last mechanic you play left him
    (`facingAt`). A crowd mechanic turns the boss but not the formation: its players wait on
    its spots until the next mechanic.
- On the fight clock the boss always faces a way, so his ring always shows its arrow (owner,
  2026-12-10, issue #488). Where a mechanic gives him a facing, he faces it. A crowd mechanic
  turns him as its scene says, as for the player who plays it.
- Where nothing gives him a facing, he keeps the facing he last had, until a mechanic gives him
  a new one (owner, 2026-12-14, issue #579): the way the last mechanic that ended left him, a
  crowd mechanic too (`facingAt`). A jump back to the middle (cactbot's "--middle--") keeps it.
  Before the first mechanic he faces the MT: each fight says which way that is at the pull
  (`FullFightData.pullFacing`, in its `index.ts`), north when it does not say, and the rest
  formation puts the tanks in front of him there. It is the engine's rule for every fight
  (`src/lib/scene.ts`); `test/lib/fight.test.ts` checks it on each one. It replaced the choice
  of 2026-12-10: he faced south for 1.5 s after a jump back to the middle (`LANDED_FOR`), then
  turned to the tanks, north, and the rest formation in the middle always faced north.
  - While the arena is split, the formation would stand in the gap between the platforms, so
    nobody goes to rest until the arena joins again; they wait where the last mechanic left them.
- Players who stack with you stand on a ring 4 units around your spot, each role at its own angle,
  so every mark shows (`stackSpot`). Neighbours on it stand 3 units apart (`STACK_APART`), so a
  stack is a tight cluster that reads as a stack (owner, December 10, issue #486). It was 6 units:
  a neat ring that read as "stand around them". A light party stack is a stack too.
- Every arena draws each mark where its player stands (owner, December 10, issues #486 and #493):
  Watch, the run, Practice and the Learn pictures, the same everywhere. A player who stands still
  never moves: once in place, they stay until a mechanic moves them or they go to rest. Two marks
  may overlap for a moment while a player walks past, as in game.
  - Rejected: fanning marks out when they overlap (a drawing rule, `fanMarks`, in #486). It hid the
    cause, players sent to one point, and on the fight clock it nudged still players whenever
    someone walked past or ran into their stack (the run into the axe stack), which looked like
    part of the mechanic. Also rejected in #486: one mark with a count ("+7"), which hides who
    stands there.
  - Instead the positions keep players apart. A stack, a light party stack and a pre-position put
    each player on their own stack spot (`stackSpot`): before Void Stardust the whole party used to
    wait on one point (`FightSeg.pre`), and your mark hid the other seven.
  - Your spot never lands on another player who stands still (`clearOf` in `src/lib/areas.ts`):
    when the correct area has room, it takes the free point nearest its middle, 5 units off them
    (`OFF_OTHERS`), still in the area, so still correct. Watch's correct route and the Learn
    pictures (`drillPicture`) use it. Heartbreak Kick with the tanks' invulns sent you onto H2's
    rest spot.
  - In Practice, before your first click, another player who starts on your mark (closer than 3
    units) moves to the nearest point 5 units off it, within 7 units of their own start
    (`offYou` in `arenaPieces`). Your mark stays where the scene puts it: it can be your tether's
    end, a clue, as in the first Arena Split towers (OT and R2). A player who takes a tether never
    moves: whether they stand on its line is a clue too.
  - A click is scored as before (`scoreClick`): anywhere in the correct area is correct. The stack
    spots come after it, around where you clicked.
  - The standing tests in `test/data/fights/standing/` fail, for every fight, when two marks stand closer than
    half a mark (2.4 units): players who stand still on Watch, and Practice before and after each
    answer. `test/data/fights/pictures.test.tsx` checks every Learn picture the same way. Fix the
    positions (with the owner), never the drawing.
- In the full fight each player runs a route like yours. On the player they move with the clock. In the
  run they go to a step's spot only once you answered it.
- The party draws in its own layer, under the labels and over the boss and weapons. Your own mark
  stays on top.
- Issue #462 (December 8): your own mark has a white glow with a thin dark edge on every arena: the
  live arena, the fight clock and every still picture (Learn, the Cheat Sheet, Home), through one
  piece, `YouMark` (owner's choice: a glow that hugs the square, in place of #436's round white
  disc with a dark ring). Every answer picture shows all eight players, you too: a card about an
  order or a time stands you in the rest formation with the others, and the other pictures stand
  you where their own party gathers or on your drill's spot. On the two Void Stardust pictures you
  stand on a puddle and hide its order number (3 the first time, 1 the second): the owner chose to
  keep it so.

## Sources, guide videos and strat notes

- Issue #96 (November 24): `npm run import:video -- <fight> <YouTube address>...` reads a fight's
  guide videos with yt-dlp and ffmpeg (both from npm). For each video it writes `notes/<fight>/videos/<id>.json`:
  each chapter's name and span, its caption lines with their times, and a still frame every 3
  seconds. With no address it imports again every video the fight has notes for.
  - A fight can have more than one guide video (owner's choice): M11S has Hector's guide
    (`w1uuwzhyf5A`) and his Fixed Stampede mini-guide (`p8cL88OKEWE`, now also on the Cheat
    Sheet's sources). The script takes any YouTube address, and nothing else.
  - Frames for every chapter (owner's choice over only named chapters): the whole video is
    downloaded once, at 720p, video only. The video and the frames stay in `.cache/video/`; the
    chapter text is committed (owner's choice, as for the strat notes).
  - The captions are YouTube's auto-captions, which repeat each line as they roll; the script
    keeps only each caption's new words. They are not exact.
  - The rule stays: a video is only for understanding. Never take a fight time or an attack size
    from it, and mark every position read from it "owner to check". Each notes file says so.
  - yt-dlp and ffmpeg come from npm (November 24), so the script works after `npm ci` on Windows,
    macOS and Linux with nothing else to install (owner's choice). They are optional
    dependencies: when a download fails (GitHub down, a CI runner), `npm ci` leaves the package
    out and goes on, and the script then looks for the tool on the PATH.
    - ffmpeg: `ffmpeg-static` (over 4 million downloads a week, kept up). Its install script
      downloads a static ffmpeg for the platform from the package's own GitHub releases, pinned
      to the package version. The binary is GPL; the site does not ship it, only this script
      runs it.
    - yt-dlp: `ytdlp-nodejs` (MIT). Its install script downloads the official standalone
      yt-dlp of the platform (`yt-dlp.exe`, `yt-dlp_macos`, `yt-dlp_linux`...) from yt-dlp's
      latest GitHub release. Not `youtube-dl-exec`, the better known one: on macOS and Linux it
      downloads the Python zipapp, which needs Python 3.10 or newer (macOS has 3.9 at most). It
      has one maintainer, so the version is exact in `package.json`. The latest yt-dlp at each
      install is on purpose: YouTube breaks old ones.
    - YouTube now needs a JavaScript runtime for yt-dlp; the script gives it the Node.js that
      runs it (`--js-runtimes node:<path>`).
    - Install scripts: npm 11 blocks a dependency's install script unless `package.json`
      lists it in `allowScripts`. The list has the four the site needs: esbuild and workerd
      (the build), ffmpeg-static and ytdlp-nodejs (these downloads). The entries are names, not
      versions (`npm install-scripts approve --no-allow-scripts-pin`): Dependabot updates the
      versions each week but not this list, so a pinned entry would block the next version.
      A new package with an install script needs an entry; `npm install-scripts ls` lists them.
  - naurffxiv's guide (https://naurffxiv.com/savage/m11s) is already a link on the Cheat Sheet's
    sources, for people. The draft job does not read it (owner's choice): the site's robots.txt
    blocks AI crawlers by name, Anthropic's among them, and allows no AI input
    (`Content-Signal: search=yes,ai-train=no,use=reference`). Do not propose an import of it
    unless naurffxiv allows it.
- Issue #95 (November 24): `npm run import:strat -- "<wtfdig address>"` writes wtfdig's strat
  notes for one fight into `notes/<fight>/strat.json`. The address is the one wtfdig shows, with
  the strat and each toggle's option after "#" (owner's choice over a fight id and choices); an
  empty part is the strat's default, so the static's `#hector::fixed` is Hector, its Arena Split
  (Hector No Buddies) and the Fixed (3CJ) Ecliptic.
  - The notes are committed, outside `src/data/` (owner's choice over the cache only, which a
    fresh clone would lack). The images stay in `.cache/wtfdig/`.
  - wtfdig draws its pages in the browser. The script fetches the page, its route file and the
    chunks it imports until one holds the fight's config (`fightKey`), and reads that chunk with
    Vite's JavaScript parser (`parseAst`): it never runs wtfdig's code. (TypeScript 7, the
    project's compiler, has no JavaScript API to parse with.)
  - Every download is cached, the page too, so a second run sends no requests; `--refresh` reads
    the page again. Requests wait 400 ms apart.
  - For each mechanic the notes keep its text as lines, its image, its source, and for each
    job type and light party the text, the image and the spot wtfdig rings on it (in percent of
    the image). A phase with no mechanics keeps its own text, image and source.
- Issue #94 (November 24): the import takes any fight. Each fight lists its sources in
  `src/data/fights/<id>/sources.json`, next to its data (owner's choice over one list in
  `scripts/`). `npm run import:sources -- <id>` imports one fight; with no id it imports every
  fight with a list, and `--check` checks them all.
  - `npm run find:sources -- <id>` finds a new fight's files at the newest commits through
    GitHub's file lists (`m10s` is cactbot's `r10s.txt` and `r10s.ts`, and BossMod's folder
    `RM10S*`), and writes the list with `"checked": false`. The import refuses an unchecked
    list, and `test/scripts/import-sources.test.ts` fails on one, so a person checks every list.
  - The import also reads cactbot's triggers and BossMod's mechanic files, into a short,
    committed summary (`sources.extra.gen.json`): each trigger's id, ability ids, English
    callouts and comments, and each mechanic class's abilities, shapes and positions. Owner's
    choice over raw copies (other projects' code, which needs their licence notices) and over
    the cache only (a fresh clone would lack them). The site does not read it; the draft does.
  - A BossMod ability whose enums comment gives no full shape ("???", "range 60 ?-degree cone")
    takes its shape from the mechanic files when the classes that name it make exactly one shape
    that fits the comment (`sizeFrom` names the file and class). BossMod's code gives a cone's
    angle and a rectangle's or a cross's width as half values; the import doubles them, to the
    full values the enums comments use. Any other one stays `shape: "unknown"` with its text, and
    the site will draw it with a "size unknown" mark (owner's choice). M11S has none. M10S has 3
    left: `ReverseAlleyOopFirst` and `ReverseAlleyOopRepeat` (their classes make two cone sizes)
    and `DeepVarialBoss` (no class names it).
  - The owner asked for one set of standard attacks that every fight draws with: issue #110,
    after #94. M11S moves onto it too.
  - M10S is imported (owner's choice, November 24) at the newest commits, for the draft. It has
    only its list and generated files, and is not one of the site's fights.
  - M12S waits (owner's choice). It will need more than the import has today: its timeline has
    a second part that starts when the first boss is defeated, so jumps reach that label from
    different times; it has two BossMod module folders (`RM12S1TheLindwurm`,
    `RM12S2TheLindwurm`); and their arenas are a rectangle and a circle, not a square.
- Issue #99, the state list (November 25): the import also reads BossMod's `<module>States.cs`
  into `sources.extra.gen.json` (`states`), for the draft. It is C# code, read as plain text in
  Node.js: each phase in the constructor, each state call of `StateMachineBuilder` with its id,
  ability or component, delay, cast time, name and time into the phase, and what its chained
  calls turn on and off. A method of the class is a phase block, kept as a group. The import
  stops on any call it does not know (a fork, an `if`, `.OnEnter`), so a person sees each new
  kind. A Roslyn tool waits until the plain text gets fragile, and only with the owner's yes.
  - cactbot stays the source of every time. `test/scripts/import-sources.test.ts` checks that each named
    state has a cactbot line within 1 second, counted from the line of the named state before it
    (BossMod's own delays drift: its summed delays reach the enrage 3.0 s after cactbot in M11S
    and 2.1 s in M10S). It prefers a line of one of the state's abilities, else any line at that
    time. The states with no line are in `STATE_MISMATCHES`, questions for the owner.
- Issue #14 (November 23): `npm run import:sources` imports both sources at pinned commits into
  `src/data/fights/m11s/source.gen.ts`, and the data files read every time and size from it. The owner chose
  a generated file over a check alone. The downloads stay in `.cache/sources/`, never committed.
  The import keeps game names as cactbot writes them, so it converts no text. A value that
  matches no source stays typed by hand, on a list in `test/data/fights/m11s/sources.test.ts`, as a question for
  the owner. `npm test` runs that test; `npm run check:sources` also compares the generated file
  with the pinned sources, which needs the network, so CI does not run that part yet (the
  owner's choice).
- The owner's answers to the import's questions (November 24):
  - A scene appears at the first cactbot line after the last hit of the mechanic before it, so
    that result stays on the arena for a moment. Void Stardust (Second Time) keeps 1:46: no line
    comes between the last weapon (1:45.1) and its first puddle (1:47.2).
  - Times in the text follow cactbot, rounded to the second (0:55.5 shows as 0:56).
  - The tornado cones and Fire Breath are drawn at BossMod's sizes: a 90-degree cone, 60 yalms
    long, and a line 6 yalms wide. The proximity AoE stays a small circle where it lands, the
    app's choice: the real one covers the whole arena.
- Issue #100 (November 24): `test/data/fights/m11s/answers.test.ts` answers every drill with its correct spot,
  for both roles and 30 pattern codes. It fails when the spot is in an attack of that step, or
  in a dropped puddle that is still on the floor. The puddle times come from the full fight
  (`due`, and `drop.life` from BossMod).
  - `reveal` was not enough: it also shows the attacks that the player takes on purpose (a
    stack, a bait, their own protean cone). So a step can list `hits`, the attacks that must
    miss the correct spot. Five places set it: the scythe weapon (the donut and the other seven
    cones), Raw Steel Trophy's scythe (the two tank cones), the tornadoes (the other seven
    cones), and Two-way and Four-way Fireball (the other Line Stacks). Nothing draws `hits`.
  - A scene's `overlays` count only for their puddles, at every step: the other attacks there
    can go off much later.
  - The first run found no correct spot in an attack.

## Hosting

- Cloudflare Workers Builds, project `ffxiv-raid-drills`, on the owner's personal account. Build
  `npm run build`, deploy `npx wrangler deploy`, preview `npx wrangler preview`.
- `wrangler.jsonc` needs `"previews": {}`, or the preview build fails. It also sets
  `not_found_handling` to `single-page-application`, so deep links load.
- `vite.config.ts` uses base `/`. The base `./` breaks deep paths.
- Custom domains: `ffxiv-raid-drills.app` (live) and `<branch>.ffxiv-raid-drills.app`
  (previews).
- The Cloudflare check run on GitHub has no log text. Read the state with
  `gh api repos/mander77/ffxiv-raid-drills/commits/<sha>/check-runs`. The owner can paste logs from
  the dashboard.
- The repository merges by pull request with "Rebase and merge", not by fast-forward push.
  GitHub deletes the merged branch on GitHub.
- Build watch paths (Cloudflare dashboard: the Worker, Production chosen at the top, then
  Settings > Build > Build watch paths) cover `main` only: a push to `main` that changes only
  files outside the app makes no live deploy. Branch builds ignore them (tested with two
  docs-only pushes to a test branch; others report the same), so Cloudflare's preview builds are
  off, and GitHub Actions makes the previews.
- Cloudflare's preview builds are off through its API, not the dashboard. Unticking "Enable
  Preview Builds" (Settings > Build > Branch control) did not stop them: each new branch got
  its own preview build anyway (cloudflare/developer-platform#75, open). The fix is an
  undocumented field, set by the owner with a user API token that has Workers CI edit:
  `PATCH https://api.cloudflare.com/client/v4/accounts/<account>/builds/workers/<worker tag>`
  with `{"previews_enabled": false}`. A new docs-only branch then got no Cloudflare build;
  `main` still builds. To undo it, send `true`. Cloudflare may change or drop the field: if
  branch pushes get a "Workers Builds" check again, look here first. The fallback is to
  disconnect the repository in Cloudflare and deploy `main` from GitHub Actions too.
- Build watch paths, how they match: Cloudflare drops the changed files that match an exclude path first, then builds if any file
  left matches an include path. Its wildcard `*` may stand only alone or at the start or end of
  a path. Include: `*`. Exclude: `docs/*`, `*.md`, `.github/*`, `.claude/*`, `skills-lock.json`,
  `test/*`, `e2e/*`, `scripts/*`, `playwright.config.ts`, `biome.json`,
  `components.json`, `.gitignore`, `.gitattributes`, `.nojekyll`. Everything else counts as the
  app (`src/`, `public/`, `index.html`, `package.json`, `package-lock.json`, `vite.config.ts`,
  `tsconfig.json`, `wrangler.jsonc`, `.node-version`), and so does any new file, so a forgotten
  path costs a build, never a missed deploy. Cloudflare builds anyway for a push with 20 or more
  commits or 3000 or more changed files. When a new file outside the app comes in at the top
  level, add it to the exclude list in the dashboard, here and in `paths-ignore` in `.github/workflows/preview.yml`.

## CI and the main ruleset

- GitHub Actions, `.github/workflows/ci.yml`, on pull requests to `main` and on pushes to
  `main`, not on a branch push alone: the owner chose this on November 23 to save Actions
  minutes, so a branch runs CI only once it is ready for a pull request. Two required checks:
  "Lint, types, tests, build" and "Browser tests" (Chromium, Firefox and WebKit; the Playwright
  report is kept for 14 days when a test fails). A small job, "What changed", reads
  `@playwright/test` from `package-lock.json`, and the browser tests run in
  Playwright's image of that version (`mcr.microsoft.com/playwright:v<version>-noble`), so it
  downloads no browser and runs no `apt-get`, and a Dependabot update moves the image with the
  package. `npx playwright install --with-deps` once hung for 10 minutes on a slow Ubuntu mirror
  and blocked `main`. A browser cache was not chosen: the Playwright docs say it saves little,
  and it does not cover the system libraries, which were the slow part. On CI the browser tests
  run fully parallel on 4 workers (the runner's CPUs), against the built site (`vite build`,
  then `vite preview`), not the dev server, whose first visit to each page is slow. On your
  computer they use the dev server. Actions are pinned to a commit, the token can only read, and a newer push cancels an older run of the same pull
  request (not on `main`, where each commit keeps its run).
- What a pull request runs (owner's choice, December 7, issue 413). Before, every pull request
  ran everything: 3 min 56 s for docs only, 4 min 50 s for an app change, with `npm test` at
  1:45 to 3:00 on the runner's 4 CPUs and the three browsers at 2:30 to 3:24 one after another.
  Now:
  - A push to `main` runs every check, so two branches that broke each other are found at once.
  - On a pull request, `scripts/ci-changes.mjs` reads the change (GitHub's merge commit against
    its first parent, `main`; `--no-renames`, so a file moved out of `src/` counts). The browser
    tests run only when a changed file is not in the Preview workflow's `paths-ignore` list, or is
    one of the files they read (`e2e/`, `playwright.config.ts`, `.github/`). The script reads
    that list from `preview.yml`, so there is one list.
  - On a pull request, the unit tests are `npm run test:changed` (`scripts/test-changed.mjs`):
    `vitest run --changed`, the test files that import a changed file, then the tests that read
    files with `node:fs`, which `--changed` cannot follow (`FILE_READERS`; a test fails when a
    test file that imports `node:fs` is missing from it). `forceRerunTriggers` in
    `vite.config.ts` runs every test when the config, `package.json`, `package-lock.json`,
    `tsconfig.json` or a test helper (`test/*.ts`, `test/setup/`, `test/fixtures/`) changed; a
    change to a workflow does too. The risk taken: a test that depends on a file it neither
    imports nor reads with `node:fs` is missed on the pull request, and found by the run on
    `main`. A change to `src/lib/` reaches 132 of the 186 test files, a fight's data about
    110, every fight and pattern code included; a component about 10; docs none but the readers.
  - The unit tests run in two shards (`--shard`), the browser tests one job per browser, side by
    side. Each required check is a small job at the end with `if: always()` that passes only
    when its jobs passed, or when the browser tests were skipped because "What changed" said so.
    GitHub counts a skipped required check as passed, and a job skipped because a job it needs
    failed may let a pull request merge (GitHub's "Troubleshooting required status checks"), so
    the required checks themselves never skip. The ruleset needed no change.
  - `npm ci --ignore-scripts` in CI: with the npm cache already restored, the 40 s were the
    install scripts of ytdlp-nodejs and ffmpeg-static, which download their programs for
    `npm run import:video`. The tests, the build and the browsers need no install script.
    `--omit=optional` was tried and breaks Rolldown's native binding.
  - Measured on real pull requests: a docs-only change took 44 s (run 47953669779: unit tests on
    4 files, no browser tests, `npm ci` in 6 s), and a change that runs everything 2 min 47 s
    (run 47953129932: the unit tests' halves 0:54 and 2:21, the browsers 1:30, 2:04 and 2:25).
  - Not chosen: Vitest's `threads` pool (7% faster at 4 workers), and a path filter on the
    workflow (GitHub leaves a filtered workflow's checks pending, and a pull request needs them).
- Pull requests, not fast-forward pushes (owner's choice, November 23). With several sessions
  at work, each publish moved `main`, so every other branch had to rebase, and each rebase was a
  new commit with a new CI run and a new preview approval. The ruleset's required checks are not
  strict (a branch need not be up to date with `main`), so GitHub merges a pull request whose
  last commit passed CI even when `main` moved, and "Rebase and merge" puts its commits on top.
  The cost: two branches that passed on their own are not tested together before the merge. CI
  on `main` runs after it. GitHub's merge queue would close that gap, but it needs a repository
  owned by an organization.
- A repository ruleset, "main", on the default branch, with no bypass (the owner too): the two CI
  jobs must have passed (on a pull request's last commit, or on the commit a direct push ends
  on), no force push, no deletion, linear history (no merge commits). CI no longer runs on branch
  pushes, so a direct push to `main` always fails this rule: every change goes through a pull
  request. In an emergency, turn the ruleset off in Settings > Rules > Rulesets, and back on after.
- A second ruleset, "main: pull requests": only the owner may push to `main` directly. Everyone
  else needs a pull request, merged by rebase or squash. It needs no approval: the owner chose
  this so their own pull requests merge without a bypass. GitHub cannot tell rules apart by who
  wrote a pull request, but only people with write access can merge one, and today that is only
  the owner. Give someone else write access, and set the approvals back to 1 first. The
  repository admin role (only the owner) bypasses this ruleset only. It is a ruleset of its own,
  because a bypass covers a whole ruleset, and the CI rule must bind the owner too.
- `npm run publish` pushes the branch and opens its pull request. It pushes with
  `--force-with-lease --force-if-includes`, so a rebased branch goes up with no manual force
  push, but a commit that another session pushed to the branch, and this checkout has not seen,
  stops the push instead of being lost. `npm run publish -- main`
  waits for the two checks on the branch's last commit, then runs
  `gh pr merge --rebase --match-head-commit <sha>`, so it merges only the commit CI checked.
- Branch previews come from GitHub Actions, not from Cloudflare's builds:
  `.github/workflows/preview.yml`, on branch pushes, with GitHub's `paths-ignore` filter (the
  same list as the watch paths), so a docs-only push makes no preview and the last one stays.
  GitHub has no path filter for a single job, only for a whole workflow, and a skipped workflow
  leaves its checks pending, so the preview is a workflow of its own and CI has no filter: CI
  reads the same list itself (`scripts/ci-changes.mjs`) to skip its browser tests. The
  job waits for the owner's approval, then runs `npx wrangler preview --name <branch>` (with "/"
  as "-"), at `<branch>.ffxiv-raid-drills.app`. It does not wait for CI. Pushes to `main`,
  pull requests and Dependabot get no preview. A pull request from a fork never gets the token.
- `npm run publish` approves the Preview run of the commit it pushed (owner's choice, November
  26, issue 188): with several sessions publishing at once, approving every preview by hand was
  many clicks. After the push it finds the commit's Preview run (`gh api
  .../actions/runs?head_sha=<sha>`), waits up to a minute for it, and approves its pending
  deployment (`POST .../actions/runs/<id>/pending_deployments`, `state=approved`) as the
  signed-in account. It checks nothing else: GitHub refuses the approval to anyone who is not a
  reviewer of "preview", so only the owner's own publishes skip the click, and a push by anyone
  else still waits for the owner. This needs "Prevent self-review" off on "preview" (today). A
  push with only docs, tests or tooling has no run: the script says so after a minute. When it
  cannot approve, it prints the run's link and the publish goes on.
- Not chosen (November 26): a second environment, "preview-auto", with no reviewer, picked by a
  first job that checked who pushed and who wrote each commit. Whoever can push can edit the
  workflow on their branch to name that environment, so the check held only while the owner
  was the only person with write access. It also meant two copies of the token. The approval
  by `npm run publish` keeps one environment, and the reviewer list stays the check. Also not
  chosen: waiting for CI before the preview (a broken branch only gets a broken preview, and
  the publish steps wait for CI before anyone tests it), and signed commits.
- The GitHub environment "preview" holds the token and asks for the owner's approval on each
  run (required reviewer: the owner; admins cannot skip it). Secret `CLOUDFLARE_API_TOKEN`: a
  Cloudflare account API token (Manage Account > API Tokens), only for this account, with
  Workers Scripts edit and Account Settings read, and an end date; renew it before then.
  Variable `CLOUDFLARE_ACCOUNT_ID`. Cloudflare has no keyless sign-in (OIDC) for GitHub
  Actions yet; check again when the token is renewed.
- wrangler is a dev dependency, because previews need wrangler 4.135 or later.
- Dependabot (`.github/dependabot.yml`) opens a pull request each week for npm (minor and patch
  together, a major alone) and for the GitHub Actions, a week after a release. Merge one with
  "Rebase and merge" (linear history), or pull its branch and publish it as usual.

## Fight review (issue #120)

- `/fight-review <fight id> [mechanic]` (`.claude/skills/fight-review/`) reviews a fight for
  accuracy. Accuracy comes first: a player takes what the site shows into the raid.
- Each kind of fact has one source: times from cactbot, sizes and shapes from BossMod, both at
  the pinned commits; strats and positions from the static, then wtfdig. Videos never decide a
  time, a size or a position.
- It checks the facts, the correct spot for each role, the order of steps, that every tab gives
  the same answer, and what a new player would do from the first line and the picture.
- It only reads. It never moves a spot or changes a strat. When sources disagree it asks the
  owner. Its findings become issues after the owner checks them.
- It runs in a fresh session, so it reads the sources and not what a session remembers.
- It works in a detached worktree with its own `npm ci`, never in the shared checkout
  (issue #130). With no fight id it reviews the only fight, or asks which one.
- Its whole-area check (`scripts/zone-sweep.test.ts` in the skill) samples every point of each
  correct area, in Practice and in the full fight, because `test/data/fights/m11s/answers.test.ts` checks only
  each area's center. It is not one of the site's tests: the first review found steps it fails
  on (issues #124 and #126), so it would fail CI today. It may join the tests once they are fixed.
- To check screens on `main`, it uses the live site, which is built from `main`.

## Tips

- Vitest hides `console.log` in a passing test. To see a value in a probe test, throw it.
- A preview answers a deep link such as `/learn` with 404 to a bare `curl`, and with the page to
  a browser. To test one with curl, send a browser's headers:
  `curl -H 'Sec-Fetch-Mode: navigate' -H 'Sec-Fetch-Dest: document' <url>`.
- An arena picture's view box is `-4 -6 108 110`. The row above the floor (y -6 to 0) holds only the
  "N", which is where the player's "Paused" badge sits.
