# How the app works

This page shows how data flows through the app, from a fight's data to a scored click. Read it
after [README.md](../README.md). [CLAUDE.md](../CLAUDE.md) has the map of every file, and
[TypeScript for C# developers](typescript-for-csharp.md) explains the TypeScript.

The rules live in plain functions in [src/lib/](../src/lib/). React components call them and draw
the result. A test can call the same functions with no browser.

## 1. Units

- **The arena is 100 by 100 units.** North is up, and y grows toward the south. The middle is
  `[50, 50]`. A `Point` is `[x, y]` ([src/types/zones.ts](../src/types/zones.ts)).
- **Directions** are degrees clockwise from north (`polar`, `angOf` in
  [src/lib/geometry.ts](../src/lib/geometry.ts)).
- **Quarter turns.** Some mechanics turn the whole arena. `quarterTurns` says how far: 0 to 3
  quarter turns clockwise. A scene is written unturned, and `rot`, `rotZone` and `rotOverlay`
  turn its points, zones and pieces when they are used.
- **Yalms** are the game's unit. Only the attacks convert them: `standardAttacks(arenaHalf)` in
  [src/lib/attacks.ts](../src/lib/attacks.ts) turns yalms into arena units, from the arena's size
  in BossMod (`BOSSMOD_ARENA_HALF`). M11S makes its set once, `ATTACK`, in
  [src/data/fights/m11s/attacks.ts](../src/data/fights/m11s/attacks.ts).
- **Time** is seconds into the fight. Every fight time comes from cactbot, through `cactbot(name, n)`
  in [src/data/fights/m11s/sources.ts](../src/data/fights/m11s/sources.ts). The player moves at
  `MOVEMENT_SPEED` arena units a second ([src/lib/route.ts](../src/lib/route.ts)).

## 2. Fight data: drills, scenes and steps

```text
FIGHTS (catalogue) ──loadFight──► FightData ──► drills[]  ──build(role)──► Scene ──► steps[]
                                            └─► fullFight ──build(role, code, choices)──► Fight
```

- **The catalogue.** [src/data/fights/index.ts](../src/data/fights/index.ts) lists each fight in
  `FIGHTS`: only its id, its names and `load`. `loadFight` loads its data the first time one of
  its pages opens.
- **The fight data.** Each fight's folder has an `index.ts` that exports one `FightData`
  ([src/types/fightData.ts](../src/types/fightData.ts)). For M11S, that is `M11S` in
  [src/data/fights/m11s/index.ts](../src/data/fights/m11s/index.ts). The shared code reads only
  this object, never a fight's own files.
- **FightGate** ([src/components/FightGate.tsx](../src/components/FightGate.tsx)) waits for the
  data and puts it in `FightDataContext`. Every page below it reads it with `useFight`
  ([src/hooks/useFight.ts](../src/hooks/useFight.ts)).
- **A drill** is one Practice mechanic (`Drill` in [src/types/drills.ts](../src/types/drills.ts)).
  M11S lists them in `DRILLS` ([src/data/fights/m11s/drills.ts](../src/data/fights/m11s/drills.ts)).
  Its `build(role, variant)` returns a `Scene` for your role. The build functions live in each
  mechanic folder's `scenes.ts`, such as `danceDrill` in
  [src/data/fights/m11s/mechanics/dance/scenes.ts](../src/data/fights/m11s/mechanics/dance/scenes.ts).
  `byRole` and `byJobType` ([src/lib/roles.ts](../src/lib/roles.ts)) pick each role's answer.
- **A scene** is what the arena shows: the setup lines, the rule, the pieces (`overlays`), the
  boss and the `steps`.
- **A step** is one question: `question`, `answer` (the answer lines) and the correct zone,
  `zone`, or `zoneFrom` when the zone depends on earlier answers. A `Zone` is a circle, a rectangle or a
  rule (`fn`). `reveal` is what the arena draws after the answer. A zone with a round edge is drawn
  one ray at a time with `rayArea` ([src/lib/areas.ts](../src/lib/areas.ts)).
- **A Learn picture** is drawn with the pieces in [src/lib/picture.ts](../src/lib/picture.ts).
  Where a drill already shows the same moment, `drillPicture` builds the picture from that drill's
  step, so the two always agree.
- **Patterns.** Random parts come from a seeded code. `buildPattern(drill, role, code)` in
  [src/lib/practice.ts](../src/lib/practice.ts) runs the build inside `withSeed`
  ([src/lib/random.ts](../src/lib/random.ts)), so the same code builds the same `Pattern`: the
  scene and its `quarterTurns`.

## 3. Scoring a click

One rule scores every click: `scoreClick` in [src/lib/scoring.ts](../src/lib/scoring.ts).
Practice, the run and Watch the Correct Moves all call it, so a spot is correct on every tab or
on none.

1. `askedZone` gets the step's zone: `stepZone` (the fixed `zone`, or `zoneFrom` of the answers so far),
   then `rotZone` turns it with the arena. A free-for-all spread (`Step.spread` with
   `freeForAll`) also cuts a spread around every other player out of the zone, as `holes`.
2. `inZone` tests the click against it ([src/lib/geometry.ts](../src/lib/geometry.ts)).
3. An incorrect click gets a reason from `whyNotAt`, when the step has `whyNot`. `stepZone` and
   `whyNotAt` are in the same file, with `attacksOf` (the attacks a step sets off).
4. The result is a `StepResult` ([src/types/drills.ts](../src/types/drills.ts)): the `spot`,
   `correct`, the `zone`, `drop` (where a puddle lands), and `why`, the reason of an incorrect
   click. `missed` marks a step of the run that you were too slow for: `scoreClick` gets
   `missed` true, and the step is incorrect wherever the spot is.

`scoreClick` with no point (`null`) answers at the middle of the zone. Only a step missed in the
run has no point. Watch the Correct Moves answers each step with its spot on the correct route.

## 4. The Practice loop

[src/pages/PracticePage.tsx](../src/pages/PracticePage.tsx) reads the drill and the code from the
address and builds the pattern with `buildPattern`. It draws
[src/components/practice/DrillScreen.tsx](../src/components/practice/DrillScreen.tsx).

- `DrillScreen` keeps one try in React state (`TryState`): the `results` so far, the `status`
  (`StepStatus`: ask, correct or incorrect), and whether Show Me was used (`helped`).
- A click calls `answerStep`, then `statusAfter` ([src/lib/practice.ts](../src/lib/practice.ts)).
- After the last step, and only without Show Me, `DrillScreen` calls `onScore`. The page passes
  it on to `record` in the progress store.
- [src/components/arena/LiveArena.tsx](../src/components/arena/LiveArena.tsx) draws the scene
  with the answers so far. `arenaPieces` ([src/lib/arenaPieces.ts](../src/lib/arenaPieces.ts))
  chooses what it draws. It joins named parts in the same file: `spawnGroups`, `tetherPieces`,
  `headMarkPieces`, `dropsOf` and `standingAt`. A scene whose pieces spawn one at a time puts each `spawn` number in its
  own spawn group (`SpawnGroup`, `spawns`), which fades once it has resolved. In Practice that
  includes the other players, placed with `partyNow`
  ([src/lib/partyRoute.ts](../src/lib/partyRoute.ts)). The full fight draws the same arena
  through `FightArena`, with a `clock` prop: the clock places the boss, and the fight screen
  draws you and the party.

## 5. The full fight

The whole fight plays on a clock, in two modes (`FightMode`): the run on Challenge (you click) and
Watch the Correct Moves on the Watch tab (`"watch"`, the player).

```text
fullFight.build ──► Fight ──newFightState──► FightState (clockRef)
                                                 │ every animation frame
                                                 ▼
                         tickFight ──► viewOf ──► setView (only when key changes)
                                   └─► frames.run ──► each useFightFrame function moves its refs
```

- **The build.** [src/pages/ChallengePage.tsx](../src/pages/ChallengePage.tsx) (the run) and
  [src/pages/WatchPage.tsx](../src/pages/WatchPage.tsx) (the player) call
  `fullFight.build(role, code, choices)`. For M11S, `buildFight`
  ([src/data/fights/m11s/fight/index.ts](../src/data/fights/m11s/fight/index.ts)) makes the
  segments from the phase files. Each `FightSeg` holds a scene (often a drill's, through `drill` in
  [src/data/fights/m11s/fight/shared.ts](../src/data/fights/m11s/fight/shared.ts)), its
  `quarterTurns`, the time it appears (`from`) and the time each step hits (`due`).
  `finishFight` ([src/lib/fightBuild.ts](../src/lib/fightBuild.ts)) reads the rest from the
  fight's `FightData`. It sorts the segments in time order, drops your own mark from their scenes
  (you are the moving marker), adds every `Hit` and the timeline lines, and gives a `Fight`
  ([src/types/fight.ts](../src/types/fight.ts)).
- **The state.** `newFightState` ([src/lib/fight/clock.ts](../src/lib/fight/clock.ts)) makes a
  `FightState`: its `time`, the answers of each segment (`results`), your clicks, and the
  `route` your marker runs. It is a plain object that changes on every frame, so the hook
  [src/hooks/useFightClock.ts](../src/hooks/useFightClock.ts) keeps it in a ref, `clockRef`,
  outside React state. Two screens call that hook: the run's
  [src/components/fight/RunScreen.tsx](../src/components/fight/RunScreen.tsx) and Watch's
  [src/components/fight/WatchScreen.tsx](../src/components/fight/WatchScreen.tsx).
- **Each frame.** The frame loop (`requestAnimationFrame`) calls `tickFight`. It moves the clock,
  skips quiet stretches in the run, and answers steps: in watch mode at the step's time, in the
  run as too slow when its hit came with no click.
- **The view.** `viewOf` ([src/lib/fight/view.ts](../src/lib/fight/view.ts)) says what the arena
  shows: the segment, its answers, the boss. It has a `key`. React draws the arena again only
  when the key changes (a new segment, an answer, the boss's turn), not 60 times a second.
  `sceneOnClock` and `bossOnClock` each give the scene or the boss with the part of the key that
  covers it, so a new input goes into the key next to its value.
  Some things change at their own time, not with an answer: the rocks of `Fight.rocks` (`clockRocksAt`)
  land, crack and explode on the clock. `finishFight` takes their pieces out of the scenes, which
  Practice still uses, so they are not drawn twice.
- **The frame functions.** Everything that moves on every frame (your marker, the other players,
  the cast bar, the casts coming up) adds a function with `useFightFrame`
  ([src/hooks/useFightFrame.ts](../src/hooks/useFightFrame.ts)). `FightFrames.run` calls them
  all. Each one moves its own SVG elements through refs, without a React draw.
  Section 9 has the parts that move this way: the countdown, the Arena Split's ease and the
  tethers.
- **Seek.** `seek` moves the clock to any time (the player's play bar, a link with `?t=`).
  Going back forgets the answers after that time.

## 6. Routes: where the players stand

A route is a list of `Stop`s ([src/lib/route.ts](../src/lib/route.ts)): a spot and the time of
its hit.

- `correctRoute(fight)` gives your correct spots for the whole fight. It scores each spot with
  `scoreClick`, so the next zone can depend on it. Watch the Correct Moves runs this route.
- `clickRoute(fight, clicks)` turns your clicks in the run into a route.
- `runnerAt(route, t, rest)` says where a marker is at time `t`: it walks from stop to stop at
  `MOVEMENT_SPEED`, and goes to its rest spot in a long quiet stretch. A marker never moves
  faster than a walk, except in a knockback's throw: one that gets somewhere late walks on from
  there. `test/lib/fight.test.ts` walks every marker through whole fights frame by frame to check it.
- `partyRoutes` ([src/lib/partyRoute.ts](../src/lib/partyRoute.ts)) gives each other player's
  route, from each step's `party` spots. `partyRoutesOf` and `playerAt`
  ([src/lib/fight/party.ts](../src/lib/fight/party.ts)) read it on the clock; `youAt` gives
  your own marker.
- `restOf` ([src/lib/rest.ts](../src/lib/rest.ts)) is where each player rests between
  mechanics: their `restSpot` of the rest formation, around the boss where he stands
  (`bossAfter` in [src/lib/scene.ts](../src/lib/scene.ts)).

## 7. Stores

Zustand keeps the state that more than one page needs, saved in the browser
([src/stores/](../src/stores/)). A component reads one value with a selector, such as
`useRoleStore((s) => s.role)`, and draws again only when that value changes.

- `useRoleStore` ([src/stores/role.ts](../src/stores/role.ts)): your role, such as H1. The header's
  `RoleSwitch` sets it. Every build takes it.
- `useProgressStore` ([src/stores/progress.ts](../src/stores/progress.ts)): your scores for each
  fight and role (`record`, `score`), and the round on each tab.
- `useSettingsStore` ([src/stores/settings.ts](../src/stores/settings.ts)): the settings of
  Challenge and Watch: seconds to decide, whether the run pauses at each new mechanic
  (`pauseAtMechanics`), the player's speed, and each fight's pattern picks (`choicesOf` cleans them).

## 8. Pages and addresses

[src/App.tsx](../src/App.tsx) holds the routes (React Router). Every fight page sits under
`/:fight?`, inside `FightGate`: `watch/:code?/:picks?`, `learn/:card?`, `practice/:drill?/:code?`,
`challenge/:mode?` and `sheet`. `scopeOf` ([src/lib/fightScope.ts](../src/lib/fightScope.ts))
reads the fight from the address. The tabs are listed in [src/lib/tabs.ts](../src/lib/tabs.ts),
each with its route pattern, and App draws every tab's page but Home inside one layout route,
`TabLayout` ([src/components/TabLayout.tsx](../src/components/TabLayout.tsx)): the page's
`<main>`, its `<h1>` and the tab's intro, with the page in its `<Outlet>`.

- The player's address holds its fight: `/watch/<code>[/<picks>][?t=<seconds>]`. `playerLink`
  ([src/lib/watch.ts](../src/lib/watch.ts)) writes it, and `/watch` alone opens a new fight with
  your saved picks. Paused, the player writes the moment in `?t=`, so a copied link opens there.
- Challenge's quick round is `/challenge/quick` and its run `/challenge/run`, so Back goes to
  the start and a reload starts a new one. The run's fight is the page's state, not the address.
- Practice's Watch in the Fight calls `mechanicLink` ([src/lib/watch.ts](../src/lib/watch.ts)):
  it builds fights until one has the mechanic (your picks first, then one pick changed at a
  time), and opens the player paused where the mechanic starts (`FightSeg.from`).
- Learn's deck is `learnDeck` ([src/lib/learnDeck.ts](../src/lib/learnDeck.ts)): the mechanic
  cards in fight order, with the timeline cards ("what comes next") between them by time.

## 9. More of the fight clock

These parts of the clock came after the first five. Each one runs on the fight clock, so a pause
stops it and 2x speeds it up.

- **The fight's arena.** `FightArena`
  ([src/components/fight/FightArena.tsx](../src/components/fight/FightArena.tsx)), in the run and
  in Watch, draws a `LiveArena` with its `clock` prop: the boss where the clock puts him, your moving marker
  (`Runner`), the other players (`PartyRunners`) and the effects below.
- **Paused frames do nothing.** The frame loop in `useFightClock` still runs while paused, but a
  frame where the clock stands still (no time passed, no hit, no answer) is skipped, unless a
  part of the screen asked for one with `invalidate` (`dirty` in
  [src/hooks/useFightFrame.ts](../src/hooks/useFightFrame.ts)): a part that just drew new
  elements, or a box that changed size. A seek, an answer or a click calls `refresh` itself.
- **Hit flashes.** When a frame passes hits, `useFightClock` keeps the last one with `setHit`, with
  where the boss stands and where the tanks are (`tanksAt`). `HitEffect` in `FightArena` flashes
  the floor in the hit's category colour, or draws a tank buster on the tanks where they stand.
  `HitLabel` names the hit over the arena, and in the run `RunResult` shows your result; each
  keeps the mechanic it came in (`si`) and goes when the arena shows another.
- **The countdown.** In the run, the last `LEAD` seconds before a mechanic show 3-2-1
  (`countdownOf` in [src/lib/fight/clock.ts](../src/lib/fight/clock.ts), drawn by `Countdown`).
  While a step is asked, `CountdownRing` around the boss empties as its hit comes, and turns red
  at the end (`promptOf` gives it).
- **Pauses at each mechanic.** With `pauseAtMechanics` on, `tickFight` pauses the run when a new mechanic
  shows, notes it in `pausedAtSeg` and sets `waitingForGo`. The Pause button then says Go; Go, a step chip or a click on a cast clears it.
- **The Arena Split.** A fight whose arena splits has `Fight.platforms`. `viewOf` draws the two
  platforms from the split until the arena joins again, also between mechanics. `splitViewOf`
  ([src/lib/splitFraming.ts](../src/lib/splitFraming.ts)) picks what the picture frames: the
  platform your marker is on, or the whole split. `SplitEase` eases the picture to a new framing
  over `SPLIT_EASE` seconds of the clock. A seek, a pause or less motion lands it at once.
  `FightArena` keeps one `SplitEase` for the whole fight, so the move goes on into the next
  mechanic.
- **The rest formation waits for the split.** The rest formation stands in the gap between the
  platforms, so while the arena is split nobody goes to it: `restOf`
  ([src/lib/rest.ts](../src/lib/rest.ts)) says it starts at the end of the split. A move from one
  mechanic on the split arena to the next goes straight (`Stop.straight`).
- **Pre-positions.** A segment whose first move is known in advance has `pre`
  ([src/types/fight.ts](../src/types/fight.ts)): the runner goes there just after the last hit
  before it, not to its rest spot. `partyPre` does the same for the other players it names.
- **The facing fade.** A step that asks which way the boss faces (`facingAsked` in
  [src/lib/facing.ts](../src/lib/facing.ts)) shows a small arrow on his ring. A player mark over
  that arrow fades while the step is asked (`coversFacing`), so the mark does not hide the tell.
  In Practice `arenaPieces` lists the faded marks (`faded`), and `LiveArena` sets `data-faded` on
  them. On the clock the frame functions of `FightArena` call `setFaded`
  ([src/lib/dom.ts](../src/lib/dom.ts)) as the markers move. The arena's CSS draws the fade.
- **The crowd.** `Fight.crowd` holds the mechanics you do not play that the others still do
  (Great Wall of Fire for a player who is not a tank). `partyRoutes` reads only their party
  spots, so the others move while you stand. `mechanicsOf`
  ([src/lib/fight/clock.ts](../src/lib/fight/clock.ts)) puts them among `Fight.segs` in time
  order, so Watch's ticks and mechanic row, and the prompt's next mechanic, stop at them;
  `crowdAt` says one is on, and the prompt and panel say you do not resolve it.
- **Tethers.** `Scene.tethers` ([src/types/drills.ts](../src/types/drills.ts)) holds your tether
  (`you`, drawn by `Runner`, which follows you) and the other players' (`party`, drawn by
  `PartyRunners`). `Tether` ([src/components/arena/Tether.tsx](../src/components/arena/Tether.tsx))
  draws one, red until it is stretched past `TETHER_STRETCH`, then blue. A taken tether (`take`)
  runs from its portal to its rock until its player stands on its line, then to that player
  (`TakenTether`). On the clock `takeTethersShown` says when taken tethers show, and
  `tethersResolved` when the tethers go.

## Traced: a click becomes a scored answer

In Practice:

1. [src/components/arena/Arena.tsx](../src/components/arena/Arena.tsx): the SVG's `onClick` calls
   `toArena`, which turns page pixels into arena units with the screen matrix of the group that
   holds the floor, not the SVG's. So a click stays correct when the Arena Split scales and moves
   the floor.
2. [src/components/arena/LiveArena.tsx](../src/components/arena/LiveArena.tsx): passes the point
   on as `onPointClick`, until every step is answered: then the arena takes no click.
3. [src/components/practice/DrillScreen.tsx](../src/components/practice/DrillScreen.tsx):
   `handleArenaClick` calls `answerStep`. Two more places drop a click here: while you review a
   step after the try, `DrillScreen` gives the arena no `onPointClick`, and after an incorrect
   spot `handleArenaClick` does nothing until you go to the next step, so a click does not
   answer by accident.
4. [src/lib/practice.ts](../src/lib/practice.ts): `answerStep` takes the next step and calls
   `scoreClick`.
5. [src/lib/scoring.ts](../src/lib/scoring.ts): `scoreClick` returns the `StepResult`.
6. `DrillScreen` adds it to `results`, sets the status with `statusAfter`, and after the last
   step calls `onScore`.
7. [src/pages/PracticePage.tsx](../src/pages/PracticePage.tsx): `onScore` calls `record` in
   [src/stores/progress.ts](../src/stores/progress.ts).

In the run:

1. [src/components/arena/Arena.tsx](../src/components/arena/Arena.tsx): `toArena`, as above.
2. [src/components/fight/FightArena.tsx](../src/components/fight/FightArena.tsx): the
   run's arena is `FightArena`, which draws a `LiveArena` with its `clock` prop.
   `LiveArena` passes the point on as `onPointClick`, as in Practice, and `FightArena` gives it
   to the fight screen.
3. [src/components/fight/RunScreen.tsx](../src/components/fight/RunScreen.tsx):
   `FightArena` is drawn by the run's screen, which owns the clock through `useFightClock`.
4. `RunScreen`: `handlePointClick` asks `segOpenToClick` which segment can take a click now.
   None can while paused, before the step's tell (`askFrom`: a step hidden until the boss turns
   opens only once he turns), or while the last answer's result still shows (`showingResult`).
   Then it returns -1, and an early click does nothing.
5. [src/lib/fight/clock.ts](../src/lib/fight/clock.ts): `answerFightStep` calls `scoreClick`,
   adds the result to the state, saves the click, and builds the route again with `clickRoute`.
   At a segment's last step it returns `scored`.
6. `RunScreen`: `showAnswer` shows the result, and calls `score` in
   [src/stores/progress.ts](../src/stores/progress.ts) when a segment is done. `refresh` draws.

## Traced: the clock moves the players in Watch the Correct Moves

1. [src/hooks/useFightClock.ts](../src/hooks/useFightClock.ts), called by `WatchScreen`: the
   first draw calls `newFightState` with mode `"watch"`. It builds the route with
   `correctRoute` ([src/lib/route.ts](../src/lib/route.ts)).
2. `useFightClock`: an effect starts the `requestAnimationFrame` loop. Each frame calls `onFrame`,
   with the seconds since the last frame.
3. [src/lib/fight/clock.ts](../src/lib/fight/clock.ts): `tickFight` moves `time` on (times the
   speed). At each step's time (`watchTime`) it calls `answerFightStep` with that step's spot on
   the route.
4. `useFightClock`: `refresh` calls `viewOf` ([src/lib/fight/view.ts](../src/lib/fight/view.ts))
   and `setView` when the key changed, then `FightFrames.run`
   ([src/hooks/useFightFrame.ts](../src/hooks/useFightFrame.ts)).
5. When `setView` gave a new view, React draws `WatchScreen` again. It passes the view to
   `FightArena`, which passes the scene, its answers and the clock's facts to `LiveArena`.
   `LiveArena` calls `arenaPieces` ([src/lib/arenaPieces.ts](../src/lib/arenaPieces.ts)) and
   draws the pieces by layer. This is the only React draw; the steps below move refs.
6. [src/components/fight/FightArena.tsx](../src/components/fight/FightArena.tsx): the
   `Runner`'s frame function calls `youAt` ([src/lib/fight/party.ts](../src/lib/fight/party.ts)),
   which calls `runnerAt` with `restOf`, and moves your marker through its ref.
7. `PartyRunners`, in the same file: its frame function calls `partyRoutesOf` (built again only
   when an answer comes in), then `playerAt` for each other player, and moves each marker
   through its ref.

## Traced: Learn and the quick round score an answer

A card's answers carry their own `correct` flag, so no zone or click scoring is needed.

1. [src/components/quiz/QuestionCard.tsx](../src/components/quiz/QuestionCard.tsx): a click or a
   number key picks an answer, and Lock In (or the click itself, on a card with no previews)
   calls `lockIn`. It calls `onAnswer` with the answer's `correct` flag, once per card.
2. On Learn, [src/components/quiz/QuizDeck.tsx](../src/components/quiz/QuizDeck.tsx) passes
   that to `record` in [src/stores/progress.ts](../src/stores/progress.ts), which counts it in
   the card's score and in the Learn round.
3. In the quick round, [src/components/fight/QuickRound.tsx](../src/components/fight/QuickRound.tsx):
   `handleAnswer` calls `score` (the card's score only, no round) and counts it. A timed card
   whose `TimerBar` runs out calls `onTimeout` instead: `handleTimeout` scores it incorrect and
   counts a freeze. `quickRound` ([src/lib/quickRound.ts](../src/lib/quickRound.ts)) picks the
   next round's cards: one you never saw, or often answer incorrectly, comes up more.

## Words

One idea has one name. The list is in [CLAUDE.md, "Words in the code"](../CLAUDE.md#words-in-the-code).
