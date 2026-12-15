# FFXIV Raid Drills: notes for Claude

This file tells a new Claude session how to continue the work on this repository. Read it before
you change anything. Read `docs/decisions.md` before you change the app: the engine, a shared
rule or the layout of a screen. Read the fight's own `decisions.md`
(`src/data/fights/<id>/decisions.md`) before you change a mechanic, a position or a strat of
that fight.

This repository is public. Everything you commit is public too, so never commit personal data,
tokens or account details.

## What the site is

- A personal hobby site to practice M11S (The Tyrant, Savage) away from the raid.
  Today it has one fight and every job type: tank, healer, melee and ranged. More fights can come
  later.
- The owner is the GitHub account `mander77`. The owner plays a healer in a static and shares the
  live link with the static.
- Live site: https://ffxiv-raid-drills.app (built from `main`). It runs the React site.
- The site was rebuilt in React, Tailwind CSS and shadcn/ui in five steps (issues #18 to #22) on
  a `rebuild` branch, which merged into `main` when every tab was back. Git history on `main`
  keeps the old code (`src/views/`).
- Branch previews: `https://<branch>.ffxiv-raid-drills.app/`, with "/" in the branch name as "-".
- Hosting: Cloudflare Workers Builds on the owner's personal Cloudflare account. A push to
  `main` deploys the live site only when it changes the app, not for only docs, tests or tooling
  (build watch paths). Branch previews come from GitHub Actions (`preview.yml`): when a branch
  push changes the app, the Preview workflow waits for the owner's approval, then makes the preview.
  `npm run publish` approves it as the owner.
  See `docs/decisions.md` for the hosting details.
- CI: GitHub Actions (`.github/workflows/ci.yml`) runs lint, the type check, the unit tests, the
  build and the browser tests on pull requests to `main` and on pushes to `main`, not on a
  branch push alone, to save Actions minutes. Every change reaches `main` through a pull
  request, merged with "Rebase and merge": a ruleset on `main` merges one only after both
  required checks ("Lint, types, tests, build" and "Browser tests") passed on its last commit,
  and blocks force pushes, deletion and merge commits. GitHub rebases the branch as it merges,
  so a branch that fell behind `main` needs no new CI run. A push to `main` runs every check.
  A pull request runs only what its change can break (`scripts/ci-changes.mjs`): the unit
  tests that import a changed file (`npm run test:changed`), and the browser tests only when
  a file of the built site or of the browser tests changed (the Preview workflow's list). The
  unit tests run in two shards and the browser tests one job per browser, side by side.
- Merged branches: GitHub deletes a pull request's branch when the pull request merges (the
  repository setting "Automatically delete head branches").

## The aim of the tool

A raid lead said the tool was too complicated. Since then, the aim is narrow: learn the fight
mechanics, learn the role positions, and answer the same questions against the clock. A screen
must work with very little reading. Keep each intro to one short line. Before you add text or a
control, ask what a new, impatient player does with it.

The owner tests the site with role-played new players, one for each job type (tank, healer, melee
and ranged). The prompt is in `docs/new-player-review.md`. Run it in four fresh agents that do
not know the code, one per job type, then merge their reports and check each claim on the live site
before you act on it.

## Tabs and routes

| Tab | Route | What it does |
|-----|-------|--------------|
| Home | `/` | An arena picture from a Learn card, "Start Here" cards (each with its tab's icon; Watch first), and About Me. |
| Watch | `/watch`, `/watch/<code>[/<picks>][?t=<s>]` | Watch the Correct Moves, the player: the whole fight played correctly for your role. `/watch` opens a new fight with your saved picks, playing. The address names its fight, its picks and, paused, its moment. The place to start. |
| Learn | `/learn/<card>` | Quiz cards: the mechanic cards with arena pictures, and between them by time the timeline cards (which mechanic comes next, with a cactbot-style list). Pick an answer, then Lock In. Back, Next and one chip per mechanic. |
| Practice | `/practice/<mechanic>/<code>` | Click where you stand, one mechanic at a time. Show Me, Reset, New Pattern, and Watch in the Fight (the mechanic on Watch, paused, in a fight that has it). The code names the pattern. |
| Challenge | `/challenge`, `/challenge/quick`, `/challenge/run` | A quick round of 12 timed cards, or the run: the full fight on the clock, where you click. Back from either goes to the start; a reload starts a new one. |
| Cheat Sheet | `/sheet` | Every mechanic in fight order with its picture, rules, your own answer and links to train it, the timeline for your role, sources and your progress. |

The footer, at the bottom of every page, links to the pages that are not tabs. The styles page,
`/styles`, has no tab; the footer links to it. It shows how the site shows an answer (the real
components), and every icon the site uses, with what it means and which mechanics use it. A click
on an icon's card opens it zoomed in. Check it when you add or change an icon or an answer style.
Any other address opens Home, including the old site's addresses (`/mech/...`, `/map/...`) and the
old Timeline tab and player addresses (`/timeline/...`, `/pressure/<code>`): the owner chose no
redirects.

Each tab's address can start with the fight's id: `/m11s/learn/<card>`, `/m11s/watch/<code>`.
With one fight (today), the addresses above have no id and the header has no fight picker. With
two or more, an address with no id asks you to pick a fight (`FightChooser`), and the header
gets a fight picker (`FightPicker`). An unknown id opens Home.

The role switch (`RoleSwitch`) is in the header: one box named Role. It sets your role (H1, M2...) from its two
parts, the job type (Tank, Healer, Melee, Ranged; every job type works today, and one with no
drills would show "not yet available") and the light party (1 or 2; wtfdig calls it the group),
with "Role" on its top border. Each drill and question builds its answer for the
role.

## First time on a new computer

The tools are git and Node.js 24. Everything else comes from npm. The same steps work on
Windows, macOS and Linux, and in any shell (PowerShell too):

1. Install git and Node.js 24 (Windows: `winget install Git.Git OpenJS.NodeJS.24`; macOS:
   `brew install git node@24`). Open a new terminal.
2. Clone the repository and run `npm run setup` in the clone. It checks the Node.js version,
   runs `npm ci`, installs the browsers for `npm run e2e`, runs the type check and the tests,
   and ends with a "To do" list for anything it cannot fix itself.
   `package.json` (`devEngines`) refuses any other Node.js major version.
3. The setup only shows the commit identity; it never sets it. A clone does not bring the
   repository's git config, so on the owner's computer set it in the clone:
   `git config user.name mander77` and
   `git config user.email 220622142+mander77@users.noreply.github.com`.
   Then run `git var GIT_AUTHOR_IDENT` and make sure that it shows this name and address.
4. To publish (the owner only), install the GitHub CLI (`winget install GitHub.cli`), run
   `gh auth login` as `mander77`, then `gh auth setup-git`. The setup says if it is missing.
5. For Claude Code, install the TypeScript language server:
   `npm install -g typescript-language-server typescript`. The `typescript-lsp` plugin needs it.
   The setup says if it is missing. When Claude Code first opens the repository, it asks you to
   trust it and to install the plugins in `.claude/settings.json`. Say yes.

## Commands

You need Node.js 24 (the version in `.node-version`).

```sh
npm run setup       # first time: checks, install, test browsers, type check, tests
npm ci              # install
npm run dev         # local site; add -- --port 5174 --strictPort for a second checkout
npm run typecheck   # tsc, strict
npm test            # Vitest: unit and component tests, all of them
npm run test:changed   # only the tests a change since origin/main can break, and the tests
                       # that read files (scripts/test-changed.mjs); a change to the config,
                       # package.json or a test helper runs them all
npm run e2e         # Playwright: browser tests in Chromium, Firefox and WebKit
npm run lint        # Biome: lint and format check
npm run format      # Biome: format and fix
npm run build       # tsc, then Vite writes dist/
npm run check:bundle   # after the build: a first visit's JavaScript under its limit (gzipped),
                       # and each fight's data in a file of its own (CI runs it)
npm run publish     # the owner: checks, then pushes the branch (see "How to publish")
npm run wait-deploy -- <site> <bundle>   # waits until a deploy serves that bundle
npm run import:sources   # every fight with a sources.json: downloads its pinned files, writes its generated files
                         # (source.gen.ts: times, attack sizes, and each ability's BossMod components)
npm run import:sources -- m10s   # one fight
npm run check:sources    # fails if a generated file is out of date, then runs the source tests
                         # (and the cross-check of BossMod's state list against cactbot)
npm run find:sources -- m12s     # finds a new fight's files and writes its sources.json, unchecked
npm run import:strat -- "https://wtfdig.info/74/m11s#hector::fixed"   # wtfdig's strat notes, into notes/m11s/
npm run import:video -- m11s "https://youtu.be/w1uuwzhyf5A"   # a guide video's chapters, captions and frames
npm run import:video -- m11s                                  # again, for every video the fight has notes for
```

## Code map

```text
index.html           the page: React draws into #root
src/main.tsx         start-up: draws the React app (App.tsx) into #root
src/App.tsx          the header and the routes (React Router): one page per path. Every page but
                     Home loads from its own file when first opened (React.lazy), so a page test
                     that draws App waits for it with findBy
src/app.css          Tailwind and the shadcn/ui theme colours, light and dark (ink, slate header,
                     celery highlight; success, danger, warning and later answers; the blue hint),
                     the fonts, the ability category colours
src/lib/tabs.ts      the tabs: path, label, one-line intro and route pattern (App.tsx and the
                     tests' openRoute read it); TabPath, tabAt and tabOf
src/lib/share.ts     sharing the address of the page
src/stores/role.ts   your role (one you can pick: a ReadyRole), a Zustand store kept in the browser
src/stores/progress.ts  your scores (kept in the browser) and the round of Learn and Practice
src/stores/settings.ts  your Challenge and Watch settings (useSettingsStore): seconds to decide, pauseAtMechanics, pattern picks
                     (saved as they are; choicesOf cleans a fight's own), speed
src/stores/toast.ts  the toasts (toastSuccess): sonner loads with the first toast, not with the page
src/components/      React components: Header, Footer (links to the pages that are not tabs),
                     FightGate (the fight's pages: an unknown fight opens Home; it loads
                     the fight's data once and waits for it), FightChooser
                     (Pick a Fight, for an address with no fight when there are several),
                     FightPicker (the header's fight menu, only with more than one fight),
                     PageContainer, PageErrorBoundary (around the routes: a page that
                     did not load shows Reload, not a blank page), PageTitle (a tab page's
                     <title>: its card or mechanic, the tab, the fight, the site; Share sends
                     it), TabLayout (the layout route every tab's page but Home draws in: its
                     <main>, its <h1>, the width and the tab's intro, then the page in its
                     <Outlet>), RoleSwitch, ShareButton (a toast
                     says the link was copied), Toasts (the Toaster, drawn from the first toast on), TabNav, TabMenu (the tabs as one button below lg), ThemeProvider and ModeToggle (light and
                     dark mode),
                     CategoryIcons and CategoryKey (the ability category icons, in their colours), icons (every icon
                     the site uses, named by its meaning, and the rules they follow), MechanicIcon
                     (the icon of a mechanic's kind), CastSquare (a row's square on the fight clock's casts
                     coming up and Practice's list: filled for a hit, outlined for the boss's
                     cast, ink with its kind's icon for a mechanic), RoundDone,
                     and the pieces Learn, Practice and the fight share: RuleBox, LastAnswer,
                     StepChips, SetupText, LineList (mechanic text as a bulleted or numbered
                     list, one short line each), Tally, ChipRow, PromptBar (the question and its buttons,
                     then how the answer went, on every tab that asks), StickyBar (keeps a prompt
                     bar at the top of a narrow screen), IconButton (a button with
                     only an icon, named by its tooltip), PlayLayout (the layout Practice and
                     the fight clock (the run, Watch) share: the arena between its two columns on a wide screen,
                     one column below lg) and BarBox (the box of the bar over a list)
src/components/arena/  the arena pictures: Arena (floor, waymarks, layers, clicks; in the Arena
                     Split it frames your platform), Shape (one
                     attack, weapon or mark), Pieces (a list of overlays, one layer), Weapon (a boss weapon: its icon on the line it rests along; its
                     own overlay type is WeaponOverlay, in src/types/weapons.ts, which Overlay includes), BossMark, ZoneArea (a zone's coloured area), HeadMarker (a stack, spread or meteor marker on a player),
                     YouMark (your own mark, in a white glow with a thin dark edge, on every arena),
                     ArenaLabel (a name tag), ZoneLabel (a label placed over a zone), LearnPicture
                     (a Learn picture), LiveArena (the live arena, in Practice
                     and, with its `clock` prop, in the full fight), ArenaFrame (the one size rule for
                     every arena you play on), TurningBoss, Tether (a tether from its portal to a
                     player), PortalEdge (your tether's portal off the picture, drawn at its edge),
                     TakenTether (a tether a player takes, with its portal), svg.ts (pt, the
                     "x,y" text of a path), arena.css
src/components/arena/marks/  the small pieces Shape draws with, one file each: StackMark,
                     MeteorMark, OrderMark (an order number), SoakMark (a tower's soak dots), Push (a knockback's arrow),
                     LineStackArrows, Aim (a cone's arrow), Turn (the boss turning)
src/components/ui/   shadcn/ui components, as the shadcn CLI writes them
src/pages/           React pages, one per route: HomePage (/), WatchPage (/watch, the player),
                     LearnPage (/learn), PracticePage (/practice), ChallengePage (/challenge),
                     CheatSheetPage (/sheet), StylesPage (/styles, linked from the footer)
src/pages/styles/samples.tsx  the styles page's sample tables: categories, mechanic kinds, icons,
                     weapons, arena pieces, attacks and answer styles
src/components/practice/  Practice: DrillScreen (one drill's screen, in PlayLayout, like Watch's
                     player: clicks, Show Me, the prompt, the panel, the bar and the list),
                     MechanicList (the mechanics under their phases: a click opens one)
src/lib/practice.ts  Practice rules as plain functions: buildPattern, answerStep, statusAfter, bossFor,
                     drillsFor (the drills your job type plays, in fight order) and inFightOrder (sorts
                     drills or cards in fight order)
src/lib/scoring.ts   the one rule that scores a click (scoreClick) and a step's correct zone
                     (askedZone): Practice, the run and the correct route all call it; and the
                     step rules it reads: stepZone (a step's zone, before the arena turns),
                     whyNotAt (why a click is incorrect) and attacksOf (the attacks a step sets off)
src/components/fight/  the full fight on the clock (the run and Watch), and Challenge's start:
                     ChallengeStart, QuickRound,
                     RunScreen (the run: your clicks, the score, Pause and Quit) and
                     WatchScreen (the player: the play bar, the panel, the keys), each
                     around useFightClock, FightArena, CastBar, FightPrompt, FightHud (the
                     two together, in the run), CastList (the casts coming up, WoW-style squares
                     rising to a now mark, down the box or sideways), CastKey (its key) and
                     CastButton (a cast you click to go to it, in the player), FightPanel, FightPlayBar, FightSettings (the Settings button
                     and its sheet of pattern picks), over the arena: HitLabel (a hit's name), and the
                     run's RunOverlay (RunResult, Countdown (3-2-1), Resume and Go) and RunProgress,
                     RunScore and WatchDone (the end screens)
src/lib/fight/       the fight clock's rules as plain functions; index.ts re-exports them all:
  times.ts           the clock's times, in seconds, each the app's choice (LEAD, RESULT_HOLD,
                     CASTS_AHEAD, SEG_STAYS, ASK_BEFORE_HIT...)
  clock.ts           the state of one run (newFightState), where the fight is (activeSeg,
                     askTime), and moving the clock (seek, answerFightStep, tickFight)
  view.ts            what the arena shows (viewOf), and a hit shown over it (ShownHit)
  prompt.ts          the prompt above the arena (promptOf) and the cast bar (castOf)
  casts.ts           the casts coming up (castsAhead, castPositions, castFade)
  party.ts           where you, the other players and the tanks stand (youAt, partyRoutesOf)
src/lib/fightBuild.ts  the shared steps from a fight's data to what the site uses: buildHits
                     (each ability's hits, by the first rule of HIT_FINDERS that fits),
                     categoriesAt, tlAbilities and timelineCategories (the ability list's
                     categories), finishFight (a fight's build into the Fight the engine uses) and
                     cleanChoices (pattern picks from saved settings or a link)
src/lib/quickRound.ts  the quick round's rules (weighted cards, the timer, readingMs)
src/lib/watch.ts     the Watch tab's address: playerLink, the picks in a link (choicesText,
                     parseChoices), and mechanicLink (a Practice mechanic, paused where it starts,
                     in a fight that has it)
src/lib/learnDeck.ts  Learn's deck (learnDeck): the mechanic cards and the timeline cards by time,
                     with one chip per mechanic (ChipGroup)
src/lib/attacks.ts   the standard attacks for every fight: standardAttacks(arenaHalf) gives raidwide,
                     shadow and lineOfSight (a raidwide that a rock blocks), circle, donut, cone, proteans, line, lineStack (a line with arrows pointing in), cross, halfArena, knockback, thrown, puddle, tower, unknown
                     (the "size unknown" mark) and fromBossmod (a BossMod ability as its attack).
                     Sizes in yalms, drawn to the fight's arena
src/components/quiz/ the question cards: QuizDeck (Back, Next, chips, the round), QuestionCard
                     (answers, previews, Lock In, keys, the timer of a timed card), AnswerButton
                     (one answer, before and after you answer), TimerBar,
                     TimelinePicture
src/hooks/           custom hooks: useTimeout, useScrollToTopOnNewTab, useRound (the round on Learn or Practice), useCastTimeline (the casts coming up, moving with the fight clock), useLineDrag (drag the
                     casts coming up, or the list of mechanics), useFightFrame (run code on
                     each frame of the fight clock), useFightKeys (the fight's keys: Space, the arrows, Enter),
                     useFightClock (the fight clock: its frame loop, play, pause and seek),
                     useWindowKeydown (a page's keys, on the window), useMediaQuery, useIsWide (Tailwind's lg
                     breakpoint), useFitToScreen, useFitsScreen (an element no taller than the screen),
                     useTheme, useSectionInView (the section you have scrolled to)
src/lib/             cn() for class names; dom.ts: isPageKey (a key belongs to the page, not to a
                     button, an input, a dialog or a menu), prefersLessMotion, and setAttr,
                     setShown and setFaded (change an arena element the fight clock moves
                     through a ref, only when its value changes); reloadOnce.ts:
                     reloads the page once per visit when a file of an old build is gone
scripts/             setup.mjs (npm run setup), publish.mjs (npm run publish), wait-deploy.mjs
                     (npm run wait-deploy), import-sources.mjs (npm run import:sources and
                     check:sources; its parts in scripts/import/, a fight's own parsers in its
                     folder), find-sources.mjs (npm run find:sources), import-strat.mjs
                     (npm run import:strat), import-video.mjs (npm run import:video; npm ci brings its
                     yt-dlp and ffmpeg; CI installs with --ignore-scripts and skips them),
                     test-changed.mjs (npm run test:changed), ci-changes.mjs (what CI runs for a
                     pull request), check-bundle.mjs (npm run check:bundle): plain Node.js, so they run the same on every OS
notes/<fight>/strat.json  wtfdig's strat notes for the static's strats, written by
                     npm run import:strat: each mechanic's text for each job type and light party, its
                     image and its source. Input for the draft of a new fight; the site does not
                     read it. Never edit it by hand.
notes/<fight>/videos/<video id>.json  a guide video's chapters, written by npm run import:video:
                     each chapter's span, its caption lines with their times, and its still frames
                     (one every 3 seconds, in .cache/video/). Only for understanding: never a fight
                     time or an attack size from it, and every position read from it is "owner to
                     check". Never edit it by hand.
src/types/          the shared types, one file per area; index.ts re-exports them all: party
                     (roles, job types), zones (Point, Zone), overlays (Overlay, Boss), drills (Step,
                     Scene, Drill), quiz (QuizItem, Picture), abilities (TimelineRow, Ability),
                     fight (Fight, FightSeg, Hit, Choices; a split arena in Fight.platforms and
                     Scene.platforms), weapons (WeaponOverlay), reference (ReferenceEntry) and fightData (FightData: what
                     a fight gives the site, its data, arena sizes and full fight, `fullFight`;
                     the contract between the shared code and each fight)
src/lib/party.ts     roles: job types (JOB_TYPES), light parties, role names (ROLE_NAMES), isTank (a type
                     guard), otherTank, isSupport (a tank or a healer), partyBy (every other player
                     at a spot).
                     READY_JOB_TYPES are the job types you can pick; add one there and the type check
                     lists each byRole that lacks its roles
src/lib/roles.ts     answers by role, job type or light party (byRole, byJobType, byHealer, byTank, byLp), and
                     assertEveryKey (a record built step by step has a value for every key)
src/lib/random.ts    seeded random (random, withSeed; withPartSeed, one stream per part of a new
                     fight), pattern codes (newCode, isCode), shuffle
src/lib/geometry.ts  arena geometry: the arena's CENTER, zones, rotation, inZone, thrownTo (where a
                     knockback lands)
src/lib/mechanics/   the shared mechanic library: builders that make a step's zone, reveal, hits and
                     spread from a fight's BossMod ability and each role's spot. One file per BossMod
                     component file, each builder named after its component: genericAOEs.ts
                     (genericAOEs, standardAOEs, groupedAOEs), stackSpread.ts (stack, spread),
                     towers.ts (towers), protean.ts (protean), sharedTankbuster.ts
                     (sharedTankbuster), wildCharge.ts (wildCharge, lineStack), baitAway.ts
                     (baitAway), voidzone.ts (voidzone), knockback.ts (knockback),
                     lineOfSightAOE.ts (lineOfSightAOE), unavoidableDamage.ts (raidwideCast,
                     raidwideInstant, raidwideCastDelay: a raidwide is a row of the ability list,
                     with no step); part.ts holds
                     what they share (StepPart, areaAround, floorBut, the check at build),
                     components.ts the builder of each BossMod component (buildersOf)
src/lib/spread.ts    spreads: spreadSpots, where the players who spread with no set spot stand, each
                     a spread from the others (a free-for-all's correct area is cut in stepZone)
src/lib/areas.ts     correct areas drawn one ray at a time (rayArea, cutOut, crossCircle, toEdge,
                     fullCircle: the 361 rays once round, MIN_STRETCH: the shortest stretch kept),
                     nearestTo (the nearest correct point) and shownSpot (a zone's shown spot:
                     its ideal spot, or the nearest correct one), for every fight's zones; and
                     clearOf (your spot, off the players who stand still there: OFF_OTHERS)
src/lib/picture.ts   the pieces every fight's Learn pictures draw (tag, mark, target, orderMark,
                     the party as lists of marks: ALL, G1, PAIRED...), the answer previews (show,
                     hit, youAt, youIn), drillPicture (a picture from a drill step) and sceneParty
                     (where the others stand on it)
src/lib/drawSizes.ts  drawing sizes the arena's pieces share, such as SAFE_INSET, TARGET_R,
                     WEAPON_BADGE_R and the boss's DOT_R, the rock's outline, and a name tag's
                     box (tagBox): the arena components and a fight's pictures both read them
src/lib/arenaView.ts  the arena picture's frame: its viewBox (ARENA_VIEW, ARENA_ASPECT), the
                     waymarks (WAYMARKS), and where its floor sits in it, for the side columns
                     (FLOOR_TOP..., sideColumnHeight)
src/lib/layers.ts    the layers of an arena picture (LAYERS), and the overlays sorted into them
                     (pieceLayers, hitsFirst, isWeapon); pastEndsOf (portals past a wall)
src/lib/arenaPieces.ts  what the live arena draws (arenaPieces): the pieces by layer, your
                     answers, and in Practice the party, the tethers and your start; on the fight
                     clock (ClockFacts) the clock places the boss and the fight screen draws the rest
src/lib/rocks.ts     the rock rules: which rock pieces a picture shows (withoutChangedRocks,
                     latestRocks), the rocks on the floor after a step (sceneRocksAt), and on the
                     fight clock (clockRocksAt, withoutClockRocks)
src/lib/categoryStyle.ts  each ability category's icon and colours (CATEGORY_ICON, CATEGORY_TEXT,
                     CATEGORY_FILL, CATEGORY_BORDER) and categoryNames
src/lib/kinds.ts     each kind of mechanic: its name, meaning and icon (KINDS)
src/lib/theme.ts     the light or dark mode's context (ThemeContext), which ThemeProvider fills
src/lib/timelineCard.ts  the timeline cards of every fight, built from its timeline and ability
                     list (timelineCards), and the row a timeline card asks about (timelineRowOf)
src/lib/time.ts      fight times as text: sec ("1:24" to 84), clock and nearClock (84 to "1:24")
src/lib/fightScope.ts  the fight in the address (scopeOf, withoutFight, inFight) and FightContext
src/hooks/useFight.ts  useFight (the data of the fight you are on, once FightGate loaded it); useFightLink.ts (an address in it),
                     useArenaSizes.ts and useFightScope.ts sit beside it
src/lib/scene.ts     the boss's moves in a scene (jumpsNext, facingNext), and where he stands between
                     mechanics (bossAfter), for every fight
src/lib/reference.ts the Cheat Sheet lookups (learnCard, practiceDrill, roleAnswer, referenceByPhase)
src/data/fights/index.ts  the catalogue of fights (FIGHTS: each one's id, names and load, an
                     import() of its folder), fightById, and loadFight (its data, loaded once;
                     loadEveryFight). Add a new fight here.
src/data/categories.ts    the ability categories' names (CATEGORIES), shared by every fight
src/data/sourceLookups.ts the lookups a fight binds to its source.gen.ts (cactbot, bossmod...)
src/lib/route.ts     the moving marker's route (correctRoute, clickRoute, runnerAt, nextStop, showOf), shared
src/lib/partyRoute.ts  the other players: where each stands at each step (partyNow), and each
                     one's route in the full fight (partyRoutes)
src/lib/facing.ts    the arrow on the boss's ring (facingArrow), the step that asks about it
                     (facingAsked) and the marks that hide it (coversFacing), which fade then
src/lib/rest.ts      the rest formation between mechanics, for every player (restSpot), and where
                     each one rests on the fight clock, around the boss where he stands (restOf)
src/lib/splitFraming.ts  how an arena picture is framed (SplitFraming: moved and scaled), what a split
                     arena frames (splitViewOf, splitFramingOf), and SplitEase, which eases the
                     Arena Split to a new framing over the fight clock
src/data/fights/<id>/  one folder per fight: its FightData (index.ts), names (fightInfo.ts), data,
                     sources and decisions.md (the owner's decisions and facts for that fight
                     only). M11S's map of its folder is in .claude/rules/fight-m11s.md, which
                     loads when you open a file of the fight
src/data/fights/m10s/  M10S: only its sources.json and generated files, for the draft. It is not
                     one of the site's fights (FIGHTS).
src/data/vocabulary.ts  the conversion table and the Checklist searches of docs/vocabulary.md
test/                Vitest tests, in folders that mirror src/: the test of src/lib/route.ts is
                     test/lib/route.test.ts, of src/components/fight/CastBar.tsx is
                     test/components/fight/CastBar.test.tsx. The safety tests every fight must
                     pass are in test/data/fights/ itself (reveal, answers, spread, standing/, cards, lines,
                     pictures, codes, golden)
                     and in test/data/vocabulary.test.ts: each loops over FIGHT_DATA with
                     describe.each, so a fight added to FIGHTS runs through them with no test
                     change. Their checks are in test/safety.ts. The engine tests in test/lib/
                     (fight, route, partyRoute, rest, scene, scoring, fightBuild, practice,
                     quickRound) loop over ENGINE_FIGHTS the same way: a rule of the shared code is
                     tested on every fight. No test in test/lib, test/components, test/hooks,
                     test/pages or test/stores imports a fight's folder, test/m11s.ts or
                     test/m11sCodes.ts: each runs on the test fight, on ENGINE_FIGHTS or on a
                     small scene of its own. A fight's own cases (the scythe, Ecliptic, Arena
                     Split, its knockbacks, its moments on the clock, and its cards, mechanics,
                     picks and pictures on the screens) are in test/data/fights/<id>/, with its
                     sources: M11S's cases of the components and pages are in liveArena,
                     arenaPictures, fightArena, components and pages there, each engine test's
                     first lines name the file. Its drills are in mechanics/ there, one test
                     file per mechanic folder (mechanics/split.test.ts). The BossMod abilities of every fight's sources
                     are in test/data/fights/attacks.test.ts. The
                     tests of scripts/ in test/scripts/, the check of docs/how-it-works.md in test/docs/. The helpers stay in test/ itself.
                     test/roles.ts gives
                     the roles each drill of a fight is tested for (rolesOf(fight, id): a job type plays
                     only its drills, Drill.jobTypes). test/m11s.ts builds an
                     M11S fight the way the engine reads it, and gives a card's correct answer
                     (correctAnswer); test/fixtures/testFight is a made-up
                     second fight, small, with every optional part the engine reads (a
                     pre-position, a boss turn, a facing step, Look Ahead, a bait, a head marker,
                     a free-for-all spread, rocks, tethers, a split arena, a crowd mechanic, a
                     turned arena, a pick, variants, a puddle drop, a knockback, a boss who jumps
                     and pieces that spawn), so no engine test checks a part on M11S alone;
                     test/fixtures/testFight/library.ts holds its mechanics built with the
                     mechanic library (its plan, abilities and one drill per builder file), which
                     the tests in test/lib/mechanics/ read, and library.test.ts runs the safety
                     checks on them;
                     test/fixtures/testFight.test.ts fails when one is missing, and its list of
                     the optional fields of Step, Scene and FightSeg fails the type check when a
                     new one is not on it; its TEST_ENTRY is its catalogue entry, for a component that reads
                     the fight you are on. test/twoFights.ts mocks the
                     catalogue with M11S and the test fight (twoFights), for the tests of what
                     shows only with two fights, or with the test fight alone (testFightOnly),
                     for what shows with one. test/known.ts gives a fight's known exceptions to
                     an engine test's check (knownOf), which the fight keeps in its own
                     test/data/fights/<id>/known.ts. test/fights.ts loads
                     every fight (FIGHT_DATA, which the safety tests loop over) and gives
                     ENGINE_FIGHTS (FIGHT_DATA and the test fight): the engine tests run on each,
                     and MANY_FIGHTS_TIMEOUT, the time limit of a test that builds many fights.
                     It also gives engineFightTest, whose `fights(data, role)` fixture builds
                     a fight's engine cases (its own engineCasesOf, not exported: each code of
                     CODES with Random picks, and each value of every pick) once per test
                     file, and eachFight (a loop over built fights that names the code and the
                     picks when a test fails). test/party.ts builds a fight's Practice scenes and
                     full fights once per file for the tests of the other players. test/codes.ts holds the
                     fixed pattern codes (CODES), codesOf (a fight's codes: CODES, and a code for
                     each variant they miss), everyPattern (one code for each pattern a
                     random part can make) and eachOf (a loop over codes that names the code
                     when a test fails). test/zones.ts checks a step's zone (zoneOf,
                     drawnMatchesRule). test/golden.ts writes a drill as the text of the golden
                     table (golden): each pattern by its rolls, then every role's steps.
                     test/points.ts gives near and nearDrawn (two points
                     about the same). test/arena.tsx draws one arena piece and reads its shapes
                     (drawnPiece, polygonsOf, transformOf, arenaOnClock), for the arena tests of every
                     fight. test/m11sCodes.ts holds M11S's lists that reach every
                     pattern (ASSAULT_CODES, ULTIMATE_CODES, ORBITAL_CODES, VOID_CODES), the
                     full fights the tests build (FIGHT_CASES: every value of every pick, and
                     FEW_FIGHT_CASES, M11S's engineCasesOf) and fightTest, whose `fights`
                     fixture builds FIGHT_CASES once per test file. Tests that read the same fights share one file, so the fixture
                     builds them once. A test loops over these lists, never over random repeats. test/render.tsx draws
                     inside a fight (render, renderAt, openRoute, staticMarkup and renderOnClock:
                     the test fight unless a test names another; a test that needs M11S passes it),
                     the router set-up for page tests (renderAt; openRoute, pages at their routes),
                     the stores as a new player finds them (resetStores), a media query stub
                     (stubMatchMedia), an arena piece in an svg (drawInSvg), a kind's square
                     (kindSquare), whether an svg draws an icon (drawsIcon: an icon has no role,
                     so a test compares its shapes), and renderOnClock, a fight clock for a
                     component. test/renderApp.tsx draws the whole app in an awaited act
                     (renderAppAt), with the real catalogue; it is apart, so a test that draws
                     only a component does not load App. A test
                     finds elements by role and text, never by a lucide or Tailwind class; only the
                     arena's own SVG pieces, which have no role, are checked by their shapes.
                     test/lines.ts (assertLines) checks that mechanic text is short lines, not a paragraph.
                     test/app.css.test.ts checks app.css: each fallback font against its web
                     font, and the contrast of each ability category's colours.
                     test/sequencer.ts orders the test files, the longest first from both
                     projects (vite.config.ts), so the slowest start at once.
                     test/setup/ runs before every test file: random.ts seeds Math.random, so
                     every run gives the same result; dom.ts cleans up after each React test.
                     The .tsx tests, test/stores, test/lib/dom.test.ts, test/lib/share.test.ts and test/lib/reloadOnce.test.ts run in happy-dom (the
                     "dom" project in vite.config.ts), the rest in Node.js
e2e/                 Playwright browser tests. layout.spec.ts checks what only the real CSS shows
                     (the prompt bar that sticks on a phone, a chip row's fade). arena.ts gives
                     arenaOf, the arena you play on, found by its name as a player would;
                     role.ts gives saveRole (open the pages as a role); fight.ts gives openInFight
                     (open a page by its address inside the fight, /m11s/...)
```

## How to work with the owner

1. Make a branch from the latest `main`. When another session can use the main checkout, work in
   a git worktree, for example
   `git worktree add -b <branch> ../ffxiv-raid-drills-<name> origin/main`, and run `npm ci` there.
2. Run the dev server and check the change in a browser at desktop width (1280 px) and phone width
   (375 px). Measure positions in the page. Do not guess.
3. Run the type check, the tests (`npm run test:changed` and `npm run e2e`) and `npm run lint`.
   `npm run e2e` needs to run only when the change touches a file of the built site or of the
   browser tests: not for docs, unit tests or tooling alone (the Preview workflow's list).
4. Check the change against the official best practices of every framework and language it
   touches, before you commit. Today that is React (react.dev), Tailwind CSS (tailwindcss.com),
   shadcn/ui (ui.shadcn.com), TypeScript, Vitest, Testing Library and Playwright. Read the
   current docs (the context7 tools help), compare, and fix what does not follow them. A new
   developer who knows the framework should find their way without help. Tell the owner what
   you checked and what you changed. See "Checked against" below.
5. Commit. The header is a Conventional Commit (`feat:`, `fix:`, `chore:`). The body is plain,
   simple English: short sentences, active voice, what changed for the player and why. Write the
   message to a file and run `git commit -F <file>`.
6. Tell the owner what changed, then ask "Publish, or more changes first?" with the
   AskUserQuestion tool, so the owner can click an answer. The owner reviews in a browser before
   a publish. Publish only after the owner says so.

## How to publish

These steps put a branch on `main`, the live site, through its pull request. Other sessions
can publish in between: GitHub rebases the branch onto `main` as it merges, so you do not
rebase, run CI or approve a preview again when `main` moves.

1. Run `npm run build` and note the bundle name, `dist/assets/index-<hash>.js`.
2. From the branch checkout, run `npm run publish` (any shell, PowerShell too). The script runs
   the type check, the tests the change can break and the lint, pushes the branch as `mander77` and opens its pull
   request, if it has none yet. The pull request starts CI on GitHub. If the push changed the
   app, the script then approves its waiting Preview run as `mander77` and prints the run's
   link. If it says it could not, ask the owner to approve the run on GitHub.
3. If the branch changed the app, wait for CI to pass. Then run
   `npm run wait-deploy -- https://<branch>.ffxiv-raid-drills.app index-<hash>.js` and
   test the preview in a browser. A branch with only docs, tests or tooling gets no preview: skip
   this step.
4. From the same branch checkout, run `npm run publish -- main`. Never use the main checkout:
   another session may be working there. The script pushes the branch, waits for CI on its last
   commit and stops if it failed, then merges the pull request with "Rebase and merge". GitHub
   deletes the branch on GitHub. If GitHub cannot rebase the branch (a conflict with `main`),
   rebase it on `origin/main` yourself and run the script again; that push needs a new CI run.
   A branch that merged `main` into itself must be rebased first, because `main` takes no merge
   commits.
5. Run `npm run wait-deploy -- https://ffxiv-raid-drills.app index-<hash>.js` and check the
   live site (again, only when the app changed). CI also runs on `main` after the merge; if it
   fails, two branches that passed on their own broke each other, so fix it at once. Then remove
   the worktree and delete the local branch (`git branch -D <branch>`: its commits reached
   `main` with new names, so `-d` does not see them as merged).

## Accounts and identity

- Commit and push only as `mander77`. The repository's git config sets the identity:
  `mander77 <220622142+mander77@users.noreply.github.com>`. Before your first commit, run
  `git var GIT_AUTHOR_IDENT`. If it shows another name or address, stop and fix it. Environment
  variables (`GIT_AUTHOR_*`, `GIT_COMMITTER_*`) win over the git config.
- The publish script clears `GH_TOKEN` and `GITHUB_TOKEN`, switches the GitHub CLI to `mander77`
  and pushes through the GitHub CLI's credential helper. It needs `gh auth login` as `mander77`.
- To read a Cloudflare build result without the dashboard, run
  `gh api repos/mander77/ffxiv-raid-drills/commits/<sha>/check-runs`.

## Rules for the code

- The owner knows C# and basic JavaScript, and is new to TypeScript. Add a short `// TS note:`
  comment where the code uses a TypeScript feature for the first time.
- Light and dark mode. Colours come from the theme in `src/app.css` (`bg-header`,
  `bg-success text-success-foreground`...), each with a light and a dark value, not from fixed
  Tailwind colours such as `bg-green-50`. Colours come in shadcn's pairs: the name is the
  background, `-foreground` the text and border on it. Keep the chrome quiet (ink, gray, the slate header and
  the celery highlight), so the arena stays the focus: green, red, blue and purple mean correct,
  incorrect, the arena's hints and the roles. The arena keeps its own colours in both modes. No
  company branding.
- Code comments: plain English. No ticket numbers, no history of old layouts.
- Build the simplest shape for today's need. Do not add hooks for features nobody asked for.
- Follow the official best practices of each framework and language, so the code looks the way
  a developer who knows it expects. "Checked against" (what each review looks at):
  - React (react.dev): one component per file for shared parts, named exports, props as a named
    interface, small components over functions that return JSX, click logic in handlers and not
    in effects ("You might not need an effect"), effects only to sync with outside systems,
    keys on list items, refs for DOM access.
  - Tailwind CSS (tailwindcss.com): reuse styles with a component, not a string of class names
    or @apply. Write complete class names (never build one from parts, such as `bg-${color}-600`).
    Custom CSS goes in a cascade layer (`@layer components`). Prefer the theme's sizes and
    colours over arbitrary values.
  - shadcn/ui (ui.shadcn.com): add components with its CLI and keep them as it writes them; use
    their variants and the theme's CSS variables (`bg-primary`, `text-muted-foreground`).
    A colour a variant does not give comes from a new variant in the component (`cva`), as
    shadcn/ui's customization guide shows, not from `dark:` classes on top of a variant.
    `button.tsx` and `alert.tsx` each have two: `correct` and `incorrect`, the colours of an
    answer after you answer. `button.tsx` also has `header` (a button on the header band) and
    `current` (the place you are on, in celery). Keep them when the CLI updates the files. `slider.tsx` gives its
    `aria-label` and `aria-valuetext` to the thumb, the element a screen reader reads as the
    slider; keep that too.
  - Tests (Testing Library, Playwright): find elements by role and text, as a user would.
- The site is built with React, Tailwind CSS and shadcn/ui, in the usual React shape:
  - A component used by more than one page gets its own file in `src/components/`, named after
    it (`RoleSwitch.tsx` exports `RoleSwitch`). Inside `src/components/`, every file exports one
    component (not `icons.tsx`, the icon set, or the shadcn/ui files in `ui/`), and only
    components: Biome's `useComponentExportOnlyModules` stops any other export, so Vite's Fast
    Refresh keeps working. A component's plain functions and constants go in `src/lib/`; a few
    of those (`kinds.ts`, `categoryStyle.ts`) import their icons from `icons.tsx`. A page (one per route) goes in `src/pages/` and
    is named `<Name>Page`. A custom hook goes in `src/hooks/`, one per file named after it, and its name starts with `use`. A
    small part that only one page uses stays in that page's file.
  - The `src/` folder itself holds only the start-up (`main.tsx`, `App.tsx`, `app.css`). Plain
    functions and the values they share go in `src/lib/`, types in `src/types/`, fight data in
    `src/data/`.
  - Function components with named exports. The props are a named interface, `<Name>Props`.
  - State in hooks (`useState`), or in a Zustand store (`src/stores/`) when more than one page
    needs it. Events are JSX props (`onClick`). Do not change a React element's classes or add
    listeners to it by hand.
  - What a click starts belongs in its click handler (`handleClick`), not in an effect. An effect
    (`useEffect`) is only for keeping in step with something outside React, such as a window
    event. A timer from a handler uses `useTimeout`.
  - Use shadcn/ui for common controls (`npx shadcn@latest add <name>`) with its standard theme
    and variants (`<Button variant="outline">`). Use Tailwind's standard sizes and colours
    (`text-sm`, `text-muted-foreground`), not exact pixels. The owner chose the default look over
    the old site's look.
  - Icons come from `src/components/icons.tsx`, each named by its meaning (`ResetIcon`,
    `NextMechanicIcon`), never straight from `lucide-react`; lint stops a direct import. Only the
    shadcn/ui files in `ui/` import lucide themselves, as the CLI writes them. A new icon goes in
    `icons.tsx` and follows the rules at its top.
  - Each component, page and hook has its own test, at the same path under `test/` with
    `.test.tsx` (`src/components/quiz/TimerBar.tsx` → `test/components/quiz/TimerBar.test.tsx`).
    Every file in `src/lib/` and `src/stores/` has one too. A folder with an `index.ts` has one
    test for the folder (`src/lib/fight/` → `test/lib/fight.test.ts`). The styles page tests
    `icons.tsx` and its own `samples.tsx`; shadcn/ui's files (`ui/`, `utils.ts`) have none. Find
    elements by role and text, the way a player would.
  - Biome checks every file in `src/`, `test/`, `e2e/`, `scripts/` and the fight-review skill's scripts by itself (globs in
    `files.includes` in `biome.json`), so a new file needs no entry. Biome formats every fight's data
    files like every other file. In them (every folder in `src/data/fights/<id>/`, but its
    top-level `index.ts`, `fightInfo.ts` and `reference.ts`) it skips the lint rules
    `useTemplate` and `noComponentHookFactories` (a `byJobType` key such as `Melee` is a job
    type, not a React component). Every fight's
    `sources.json` and generated files stay out: the scripts write them.
  - Imports go one way, and Biome's `noRestrictedImports` stops the rest: the engine
    (`src/lib`, `src/components`, `src/hooks`, `src/pages`, `src/stores`) never imports a
    fight's folder, only the catalogue (`src/data/fights/index.ts`) and `FightData`
    (`src/types/fightData.ts`); `src/data`, `src/types` and `src/hooks` never import
    `src/components`: a type that a component and another file share goes in `src/types/` or
    `src/lib/`.
  - A field only some fights need is an optional group in the shared types, never loose among
    the shared fields (`Scene.tethers`, `Scene.spawning`, `Fight.platforms`), and the engine
    skips what a fight leaves out (no `ArenaSizes.rockR`: no rock is drawn).
- Leave the values in `src/data/` and `src/lib/geometry.ts` as they are. They are checked against
  cactbot and BossMod. Names may change, with the owner's OK.
- A fight time or an attack size is never typed by hand: read it from `source.gen.ts` with
  `cactbot("Crown of Arcadia", 2)` or `bossmod("CometSpread").range` (in `src/data/fights/m11s/sources.ts`).
  `test/data/fights/m11s/sources.test.ts` fails on a time that matches no cactbot line or cast start, and on a
  time in the text that is not a cactbot line rounded to the second. Its list `SCENE_STARTS`
  holds the values that are still questions for the owner.
- `test/data/fights/answers.test.ts` fails, for every fight, when a drill's correct spot stands in an attack of its step, or
  in a dropped puddle still on the floor. When `reveal` shows an attack the player takes (a
  stack, a bait, their own cone), set `Step.hits` to the attacks that must miss them. Never
  move a spot to make it pass: ask the owner, and list the case in its `KNOWN` until they answer.
- `test/data/fights/spread.test.ts` fails, for every fight, when a player stands in another
  player's spread as a spread step (`Step.spread`) hits. Mark every spread step with it. Place
  the players who spread with no set spot with `spreadSpots`. Never move a set spot to make it
  pass: ask the owner.
- The standing tests (`test/data/fights/standing/`: one file per job type on Watch, from
  `test/standing.ts`, and one for Practice) fail, for every fight, when two marks stand closer than
  half a mark (2.4 units): players who stand still on Watch, and Practice before and after each
  answer (`pictures.test.tsx` checks the Learn pictures). Every arena draws each mark where its
  player stands, so one would hide the other. Fix the positions (a stack spot, `stackSpot`;
  `clearOf`) or ask the owner about a spot. Never move marks in the drawing: a player who stands
  still never moves.
- `test/data/fights/golden.test.ts` is the golden table: what every drill builds today, in files
  a person can read (`test/data/fights/__golden__/<fight>/<drill>.txt`). For each pattern and each
  role: each step's text, zone, correct spot, reveal, hits and party. A pattern is named by its
  rolls (what its random parts came out as), not by its code, and the test finds each one in
  whichever code builds it now. A change to a mechanic shows there line by line: read the diff,
  and accept it with `npx vitest run test/data/fights/golden.test.ts -u` only when every changed
  line is meant. Never edit the files by hand.
- `test/data/fights/reveal.test.ts` fails, for every fight, when anything a step shows on the click (its `reveal`, `revealOnSpot`
  or `hits`) is already on the arena while the step is asked: in the scene's `overlays` or in a
  `cue` of that step or an earlier one. Draw it in `reveal`, never as a cue.
- The player marks are always the top layer of an arena picture.
- New attack sizes go in the fight's `attacks.ts`, not in a drill or a picture.
- The mechanic library (`src/lib/mechanics/`): a step that is a standard mechanic (attacks to
  stand out of, a stack, a spread, towers) is built by the builder named after its BossMod
  component (`source.gen.ts` lists each ability's `components`; `buildersOf` gives the builder).
  The fight gives the ability and each role's spot from its `plan.ts`; the builder makes the
  zone, `reveal`, `hits` and `spread`, and fails at build when a spot stands in an attack of
  its own step. What lands on a player (a stack's or a spread's circle, and its marker when
  BossMod puts a head icon on them) the builder draws on you where you clicked (`revealOnSpot`)
  and on each other player's spot; what lands on the floor (AOEs, towers) stays where it lands.
  A zone with a shape of its own stays hand-written in the fight's `zones.ts`.
  A new builder goes in the file named after BossMod's file, with its test in
  `test/lib/mechanics/` on the test fight's `library.ts`. `test/data/fights/mechanics.test.ts`
  checks the builders against the abilities of every fight's sources.
- A mechanic folder: each area of a fight in its `mechanics/` is a folder, whatever its size,
  with the same files (`mechanics/dance/` is the smallest, `mechanics/split/` the largest):
  - `plan.ts`: the types, the fixed spots, who goes where, and the random rolls.
  - `zones.ts`: the correct areas a step asks for, when they have a shape of their own. A folder
    whose areas all come from the mechanic library has none (`mechanics/dance/`).
  - `scenes.ts`: the scenes, with their text and the pieces they draw, and each Practice drill's
    build function, `<name>Drill` (a `Drill["build"]`). `drills.ts` holds no scene of its own:
    each entry's `build` names one of these.
  - `pictures.ts`: the Learn pictures of its cards (`<AREA>_PICTURES`), and where the other
    players stand on them (`<AREA>_PARTY`). `pictures/index.ts` joins them into
    `LEARN_PICTURES`. A mechanic with no drill and no folder (Charybdistopia) has its pictures
    in `pictures/others.ts`.
  - `index.ts`: re-exports what the other files of the fight use, so their imports stay the same.
    It does not re-export `pictures.ts`: the pictures build from the drills (`fromDrill`), so
    only `pictures/index.ts` imports them.
  The files import one way only: `zones.ts` from `plan.ts`, `scenes.ts` from both,
  `pictures.ts` from all three. A new area,
  in this fight or the next, starts as such a folder. Moving code between them must never change the order of the
  `random()` calls a scene makes, so pattern codes keep their patterns.
- A drill pattern comes from a seeded code (`withSeed`), so the same code builds the same pattern.
  Keep every random choice inside `random()`, or old codes change.

## Words in the code

One idea has one name. Use these, and add to the list when a new idea comes in.

- **Tab**: Home, Watch, Learn, Practice, Challenge, Cheat Sheet. The address and the round name
  are the tab's name in lower case: `/watch`, `/learn`, `/practice`. Only Learn and Practice
  count a round (`RoundTab`).
- **Role**: your one of the eight (MT, OT, H1, H2, M1, M2, R1, R2): `Role`, `READY_ROLES`,
  `ROLE_NAMES`, `useRoleStore`, `RoleSwitch`, `byRole`, and `role` for a variable. It is made of
  your **job type** (Tank, Healer, Melee, Ranged: `JobType`, `JOB_TYPES`, `byJobType`,
  `Drill.jobTypes`) and your **light party** (1, 2), its two parts (`RoleParts`, `partyOf`). A
  component's prop for your own role is `you` (in JSX, `role=` is the ARIA attribute). Not
  "slot": the code called the eight slots until issue #447.
- **Card**: one Learn question (`QuizItem`): a **mechanic card** (`LEARN_CARDS`,
  `FightData.learnCards`) or a **timeline card**, which asks what comes next (`TIMELINE_CARDS`,
  `FightData.timelineCards`). Learn's deck (`learnDeck`) holds both.
- **Drill**: one Practice mechanic (`Drill`, `DRILLS`). The screen says "mechanic"; the code says
  drill: a variable that holds one is `drill`, its id `drillId`. A **try** is one go at a drill,
  on its screen (`DrillScreen`).
- **Pattern**: the random parts of a drill, built from a **code** (`buildPattern`).
- **Correct** and **incorrect**: an answer that was or was not the one to give. Not "right" or
  "wrong": "right" is only a direction, so write "directly behind", not "right behind". In the
  code too: not "ok" or "bad". A step in the run is `"correct"`, `"incorrect"` or `"slow"`
  (`Answered.kind`).
- **Step**: one question of a drill. Its **status** (`StepStatus`) is ask, correct or incorrect.
  A step has its `question`, its `answer` lines and its correct `zone`, or `zoneFrom` when the zone
  comes from the earlier answers. An answered step is a `StepResult`: its `spot`, `correct` and
  `zone`. A step's place in its scene is its **step index**: a field that holds one is `stepIndex`
  (`Scene.headMark`, `Stop`, `Click`, the step chips), or names what the step does: `fromStep`
  (the step a tether shows from), `resolveStep` (`Scene.tethers`), `afterStep`
  (`Scene.platforms.gone`). Never `at`, `from` or a bare `j` in a field: those are a time, a
  point, or a local loop variable. A **time** field is `time`, in seconds into the fight
  (`Hit.time`, `FightState.time`), or as text ("1:24", `TimelineRow.time`). An answer's
  text is `Option.text`. Only an overlay's type tag stays `t` (`{t:"mark"}`).
- **Phase**: a phase of the fight (Phase 1 to 4), and nothing else.
- **Look ahead**: a step where you spot something early and act on it later (`Step.lookAhead`).
  The screen says "Look Ahead", at the start of the line, every time.
- **Facing step**: a step whose tell is the way the boss faces, the small arrow on his ring
  (`Step.facing`). While it is asked, a player mark over that arrow **fades** (`data-faded`,
  `coversFacing`).
- **Look**: the colour of a zone's area or a label (`ZoneLook`, `LabelLook`), and nothing else.
  `"correct"` is the correct spot; `"missedCorrect"` is the correct spot after an incorrect click,
  a lighter green. The prompt's colours are its **tone** (`Prompt.tone`); the run stopped at a new
  mechanic is **waiting for Go** (`FightState.waitingForGo`); the runner's wait before it moves
  is `SHOW_DELAY`.
- **Zone**: a spot on the arena. `ZoneArea` draws its area, `ZoneLabel` its label.
- **Overlay**: a piece drawn on the arena (an attack, a weapon, a tag, a player mark); `Shape`
  draws one.
- **Mark**: a player's mark on the arena, or the boss (`BossMark`). A player mark
  (`{t:"mark"}`, `MarkOverlay`) has its `label`, the role it shows; its colour is that
  role's job type's.
- **Party**: the other seven players on the arena, each at their spot (`Step.party`,
  `Scene.party`). They go to a step's spot once you answer it; `early` players go when it is asked.
  A player in a **stack** stands on their **stack spot** (`stackSpot`): one function for every
  stack, a fixed one in a fight's data or the players who stand with you. Not "pack". Every
  arena draws each mark where its player stands; positions keep marks apart, never the drawing.
  Your spot keeps **clear of** the others who stand still (`clearOf`).
  The **rest formation** is where everyone, you too, stands between mechanics (`restSpot`): the
  tanks in front of the boss, the six others on his back in max melee. The **crowd** is the
  mechanics you do not play that the others still do (`Fight.crowd`: Great Wall of Fire for a
  player who is not a tank); only their party spots are read, and the clock lists them among
  the mechanics (`mechanicsOf`), with nothing to answer. A **pre-position** is a spot a player
  goes to before a mechanic shows, when its first move is known in advance (`FightSeg.pre`,
  `FightSeg.partyPre`, `Stop.pre`).
- **Stack marker**: the marker on the player a stack goes on (`{t:"stackMark"}`). A scene's
  `headMark` is on its player until the step is answered; when it is yours, the full fight puts it
  on your moving marker.
- **Spread**: a step whose hit puts a circle on each spreader (`Step.spread`: its radius `r`,
  who carries one, `on`, and `freeForAll`). No player may stand in another one's circle.
  `spreadSpots` places the players who spread with no set spot. A **free-for-all** spread has
  no set spots: your correct area also leaves out a spread around every other player, drawn as
  **holes** (`RuleZone.holes`).
- **Spread marker**: the marker on every player for a spread, drawn as a target circle
  (`{t:"target"}`). A scene's `headMark` with `marker: "spread"` puts yours on you until you
  spread.
- **Meteor marker**: the marker on a player who carries a meteor until they drop it, drawn as a
  fireball on the top right corner of their mark (`{t:"meteorMark"}`). A scene's `headMark` with `marker: "meteor"`
  puts it on you or on `on`, and `also` on other players of the party. `HeadMarker` draws each
  kind of head marker.
- **Order number**: a small dark badge with a number beside a piece, that says when it goes off,
  1 first (`{t:"order"}`, `OrderMark`). Every picture that asks about an order numbers its
  pieces with it (`orderMark`, `orderOnTarget`, `numAt` in the pictures' helpers), never with a
  name tag.
- **Bait circle**: a circle on you the size of the attack you bait, while its step is asked
  (`Step.bait`). The full fight draws it on your moving marker.
- **Tether**: a line from a portal to a player (`{t:"tether"}`, `Tether.tsx`), red until
  it is **stretched** (`TETHER_STRETCH`; in the code its length is `stretch`), then blue. A scene's tethers are `Scene.tethers`: its `you` is
  your own, which follows you. Its `party` are the other players' (each one's portal): each
  follows its player.
  A **taken tether** (`Scene.tethers.take`, `TakeTether`) runs from its portal to its rock until
  its player stands on its line, within `onLineWithin` of it (`takeTetherEnd`), then to that player (Meteorain's Fatality
  tethers, which the tanks take). On the fight clock every tether goes at the hit of the step
  `tethers.resolveStep`, or, for a segment with `FightSeg.tethers`, shows and goes at its times
  (`takeTethersShown`). A **guide** is a move, not a tether.
- **Rock**: a meteor on the floor (`{t:"rock"}`). A hit **cracks** it (`state: "broken"`) or
  removes it (`"gone"`); a Line Stack leaves it **burning** (`"burning"`, glowing cracks) until
  it explodes; it keeps the last state a cue or an answer gave it (`latestRocks`). A **burst**
  (`{t:"burst"}`) is a cracked rock in the act of exploding, drawn in its explosion. On the fight clock, `Fight.rocks` alone draws
  each rock, from when it lands until it leaves, at its own times. A rock's place is `rock` (a
  point, `RockChange.rock`, `TakeTether.rock`); its radius is `rockR` (`Fight.rockR`, `ArenaSizes.rockR`).
- **Kind**: what you do in a Practice mechanic: spread, a stack (party, pair, light party or role
  stack), line stack, bait, puddle drop sequence, proteans (clock spots), dodge sequence, towers,
  role tower, wild charge, look ahead, knockback, chains, pair
  tether, tank buster or shared tank buster (`DrillKind`, `Drill.kind`). A mechanic that can end in more than one way
  has several kinds (the weapons: party stack, proteans, light party stack), and so does one that
  is two at once (a tower that knocks you back: towers and knockback); `kindsOf` gives them.
  A job type whose own move is another kind has its own (`Drill.kindFor`: a tank shares Raw
  Steel's axe buster while the others spread); `kindsOf(drill, role)` gives yours.
  A **role tower** (`roleTower`) is a tower only one job type soaks, `Drill.soakedBy`: the
  screen names it after that job type ("Tank Tower", `kindInfo`).
  `MechanicIcon` draws its icon; the rules for
  the icons are at the top of `src/components/icons.tsx`. Not a category.
- **Category**: an ability category of the timeline (raid damage, tank damage...).
  `CategoryIcons` draws its icon, in its colour (rule 14 in `icons.tsx`).
- **Picture**: an arena picture with its data (`Picture`, `LEARN_PICTURES`, `LearnPicture`).
- **Round**: the answers so far on one tab, for one role. The **quick round** is Challenge's 12
  timed cards (`QuickRound`).
- **Fight data**: one raid fight the site holds (`FightData`), with its id in the address
  (`/m11s/...`). Its **entry** in the catalogue (`FightEntry`, `FIGHTS`) has only its id, its
  names and how to load it. `useFight` gives the data of the one you are on. Progress and the pattern picks are
  kept for each one. Not the same as **Fight**, the full fight on the clock.
- **Fight**: the full fight on the clock (`Fight`, `useFightClock`), in two modes (`FightMode`):
  **the run** (`"run"`, on Challenge), where you click your spots and get a score ("run" means only this), and **Watch the Correct Moves**
  (`"watch"`), the player, on the Watch tab. The **clock** is the fight on the clock in either mode: say "clock",
  not "run", for both. A **frame** is one step of the fight clock (`tickFight`,
  `useFightFrame`; `onFrame` in `useFightClock`); how the Arena Split frames a platform is its **framing** (`SplitFraming`). The **split view** is what
  a split arena's picture frames: one platform or the whole split (`SplitView`, `splitViewOf`;
  `splitView` on the live arena, apart from `FightView`, `useFightClock`'s `view`). The
  **ease** is the move from one framing to the next over the fight clock (`SplitEase`). The clock's state is a `FightState`, held in `clockRef` by `useFightClock`;
  `seek` moves it to a time. A fight's builder of the full fight is `FightData.fullFight`.
- **Timeline line**: one line of the fight's cactbot timeline on the clock (`TimelineLine`;
  a fight's are `Fight.lines`). A **timeline row** is one row of the fight's timeline (a
  timeline card's list, the Cheat Sheet's table), with what you do (`TimelineRow`).
- **Reach**: how far the boss reaches, his hitbox and melee range (`Reach`), and nothing else.
  The arena's sizes are `sizes` (`ArenaSizes`).
- **Fight id**: a fight's id, such as `m11s`, is `fightId` in the code; `fight` is the fight's
  data or the fight on the clock.
- **Segment**: one stretch of the full fight with a mechanic on the arena (`FightSeg`). In the
  code a segment is `seg` and its place in `Fight.segs` is `si` (or `segIndex`).
- **Hit time**: when a step's attack goes off. A segment holds them in `due` (`due[j]`, step j),
  a route's stop in `hitTime`. In comments and text, a step "hits", not "resolves" (tethers resolve).
  The **tell** is when the run lets you answer a step: when it shows, or a moment after the boss
  turns (`askFrom`, `TELL_HOLD`).
- **Quarter turns**: how far the arena is turned, in quarter turns clockwise (`quarterTurns`, on a
  `Pattern` and a `FightSeg`; `rot` turns a point by it).
- **Stop**: one spot on the moving marker's route (`Stop`, `lib/route.ts`): its `spot`, and on
  the correct route its step's `zone`. Its times end in
  `Time`: `hitTime`, `showTime`, `clickTime`. The **runner** is a marker moving along a route (`runnerAt`): in
  comments, "the runner" or "your marker", not "the player", which is Watch.
  **Your spot** is where you went for a step, the spot the players who stand with you go to
  (`YourSpot`: its `spot` and `zone`). A stop is only a spot on a route: whether the run pauses at each new mechanic is
  **pause at mechanics** (`pauseAtMechanics`, a Challenge setting and `FightState.pauseAtMechanics`),
  and the last segment it paused at is `pausedAtSeg`.
- **Open to click**: the segment a click in the run can answer now (`segOpenToClick`), or -1.
- **Spawn group**: the pieces of a scene with the same `spawn` number, which show and fade together
  (`SpawnGroup`, `ArenaPieces.spawns`). In M11S each one is a weapon with its name tag. A group
  stands where its first piece with a place stands, not counting its name tag.
- **Jump set**: the weapons the boss jumps to in order, in Assault Evolved and Ultimate Trophy
  Weapons (`JumpSet`, `buildJumpSet`).
- **Pick**: one random part of the full fight, such as the first weapon order. `Picks` are the
  parts a fight has; `Choices` are your settings, a pick or Random each (`CHOICE_ROWS`). The
  player's address calls them picks.
- **Casts coming up**: the fight clock's line of casts, in the run and on Watch (`CastList`).
  Practice's **list of mechanics** (`MechanicList`) looks like it but stands still: it is for
  picking a mechanic. They share the square (`CastSquare`) and the drag (`useLineDrag`).
- **Prompt bar**: the bar with the question and its buttons (`PromptBar`), the same on Learn,
  the quick round and Practice. After the answer it turns green or red and says how
  it went. On a narrow screen a `StickyBar` keeps it at the top of the screen.
- **Review**: after a try (and always in Watch the Correct Moves), the step chips (`StepChips`
  with `onPick`) go to a step. During a test they only show progress. **Try From Here** answers
  the step shown and the ones after it again.

## Rules for the content

- Positions follow the owner's static. Each fight's rule, `.claude/rules/fight-<id>.md`, names
  its strat and links the guide.
- Every fight time and attack size must come from a source that anyone can check: fight times
  from the fight's cactbot timeline, attack sizes and shapes from its BossMod module (the fight's
  rule names both). `npm run import:sources` brings both in at pinned commits, and the fight's
  `sources.ts` reads them. Never guess, round or invent one, and never take one from a
  video, a guide's picture or memory. When a source is missing or unclear, ask the owner.
- To move a pin (a new cactbot or BossMod commit), change the commit in the fight's
  `sources.json`, run `npm run import:sources -- <id>` and `npm test`, and commit the new
  generated files on their own. A changed time or size goes to the owner before it ships.
- To add a fight: give it a folder in `src/data/fights/` (the M11S folder shows the shape) with
  an `index.ts` that exports its `FightData`, a `fightInfo.ts` with its names and a
  `decisions.md` for its own decisions, give it a rule, `.claude/rules/fight-<id>.md` (M11S's
  shows the shape), and add an
  entry to `FIGHTS` in `src/data/fights/index.ts`: its id, its names and `load` (an `import()`
  of its folder, so its data loads only when its pages open). The shared code needs no change. Run
  `npm run find:sources -- <id>`: it writes the fight's `sources.json` with `"checked": false`.
  The owner checks it, then sets `"checked": true` (`test/scripts/import-sources.test.ts` fails on an
  unchecked list). Run `npm run import:sources -- <id>`, and read every time and size through
  the lookups, bound to the fight's own `source.gen.ts` with `sourceLookups`.
- A number the app chooses for itself is not a fight time. Examples: how long the clock runs past
  the enrage (`AFTER_ENRAGE`), and the made-up attacks in incorrect answers (`FAKE` in
  `src/data/fights/m11s/pictures/helpers.ts`). Give it a name and a comment that says it is the app's choice.
- Never change a strat, a position or a rule without the owner. When a source and the owner
  disagree, ask.
- Words: "pattern", not "layout". "Look Ahead" is a mechanic that the boss shows early and
  resolves later (`Step.lookAhead`). Any line that tells the player to spot something early starts
  with "Look Ahead:". It replaced "Saved for later". "The run" is the scored full fight. "Watch the
  correct moves" is the replay.
- Never quiz an exact raidwide time. Ask which one comes next and whether it is soon.
- Max melee: the tanks and the melee stand in it. Healers and ranged do not have to, unless a
  mechanic needs them there (an answer whose zone or text says so).
- Player words: `docs/vocabulary.md` is the reference for every word the site shows. Check new
  or converted text against it, and add a rule there when a new idea comes in. In short: one
  idea has one phrase; mechanic names are in Title Case; "under the boss" and "max melee" are the
  only hitbox words; "the party", "light party 1" and "light party 2"; towers are soaked.
- Mechanic text (a setup, a rule, a step's answer, a card's explanation, the timeline's "what you
  do") is a list of short lines (`Lines`), one step or fact each, 16 words at most. Never write it
  as a paragraph (`test/data/fights/lines.test.ts` checks every fight). A step's first answer line is the move itself: the prompt bar and the HUD show
  only that line, and the Correct or Not there card shows them all.

## Planned work

The plans are GitHub issues. Run `gh issue list --repo mander77/ffxiv-raid-drills`.

- The React rebuild (issues #18 to #22, label "rebuild") is done and live. `docs/decisions.md`
  has the decisions behind it.
- Issue #29: use shadcn/ui Collapsible, Sonner, Progress and Item for parts the site built itself.
- Issue #15: the white frame around the Home picture.
- The issues were written before some later changes. Before you start one, make sure that it
  still matches the code.

## Where to find more

- `docs/how-it-works.md`: how data flows through the app, for a new developer: units, fight
  data, scoring a click, the Practice loop, the full fight, routes and stores, the newer parts of
  the fight clock (tethers, the countdown, the Arena Split), with two traced
  paths. `test/docs/how-it-works.test.ts` fails when a link or a name in it no longer exists, so
  update the page when you move or rename what it names.
- `.claude/skills/fight-review/`: `/fight-review <fight id> [mechanic]` reviews a fight against
  its pinned sources and the static's strat, and checks that each screen teaches the correct
  move in the correct order. It lists everything the boss does, finds what the site leaves out
  or does not draw on the arena, and splits a whole fight between subagents. Its scripts
  (`zone-sweep`, `coverage`) run every drill variant and every pick; the type check and lint check them, though no test runs them. It only reads and reports. Run it in a fresh session, after a
  change to a mechanic and before a new fight ships.
- `docs/vocabulary.md`: the words the site shows, with a conversion table for outside sources.
- `docs/decisions.md`: the decisions for the whole app, ideas the owner rejected (do not propose
  them again), the engine rules, planned work, and hosting details.
- `src/data/fights/<id>/decisions.md`: one fight's own decisions, fight facts and strat
  corrections, and the ideas the owner rejected for that fight.
- `.claude/rules/`: path-specific rules for Claude Code. `fight-<id>.md` holds one fight's strat,
  sources and folder map. It loads only when Claude opens a file of that fight (its `paths:`:
  `src/data/fights/<id>/`, `test/data/fights/<id>/`, `notes/<id>/`). It names the fight's
  `decisions.md` and does not import it, so the long file loads only when Claude reads it.
- `docs/new-player-review.md`: the role-play prompt for a usability test, one player per job type.
- `docs/ux-review.md`: the prompt for a UX review of the live site.
- `docs/code-review.md`: the prompt for a whole-codebase review: standards, DRY, sprawl, readability for a new developer, more fights, and speed on phones and desktops.
- `docs/new-fight.md`: the prompt that drafts a new fight: it asks the owner for the resources,
  imports them, plans the mechanics, builds the mechanics that fights share as a common library,
  drafts the fight for every job type and checks it. It stops for the owner three times.
- `README.md`: set-up for a person.
- `.claude/skills/shadcn/`: the official shadcn/ui skill for Claude Code (from
  https://ui.shadcn.com/docs/skills). It loads by itself when you work on shadcn/ui parts and
  reads the project's set-up with `npx shadcn@latest info`. `skills-lock.json` pins its version.
  To update it: `npx skills update shadcn -p -y`. Keep its files as the tool writes them.
- `.claude/settings.json`: turns on four plugins from Anthropic's official marketplace
  (`claude-plugins-official`) for every session in the repository:
  - `context7`: the current docs of React, Tailwind CSS, shadcn/ui, Vitest and Playwright, for
    step 4 of "How to work with the owner".
  - `typescript-lsp`: type errors and go to definition in Claude Code. It needs
    `typescript-language-server` (see "First time on a new computer").
  - `playwright`: a browser that Claude drives, to check a change at 1280 px and 375 px and to
    measure positions in the page. It is not `npm run e2e`.
  - `claude-md-management`: checks this file against the code, and `/revise-claude-md` adds what
    a session learned.
