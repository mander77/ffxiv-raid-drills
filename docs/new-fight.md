# New fight

A prompt for a fresh agent that drafts a new fight for the site. It first asks the owner for the
resources (the wtfdig link, guide videos, raidplans, the static's own notes). Then it imports
them, plans the mechanics, builds the mechanics that fights share as one common library, drafts
the fight for every job type, and checks its own work. The aim is a draft that is 90% correct, so the
owner only makes small changes.

Run it in a new session, in the repository. Change the repository path in it to your clone. The
agent stops three times for the owner's approval: after the plan, after the design of the common
library, and before it pushes anything. It never publishes and never merges.

What makes the draft more correct:

- **Give it more at the start.** The static's own notes, and every place where the static differs
  from the guide, are worth more than a second video.
- **Answer its questions.** A question at the plan costs a minute. A wrong spot in the draft
  costs a review.
- **Let it finish the checks.** The last step runs the fight review (`/fight-review`) on the
  draft and fixes what it finds, before the owner sees the draft.

## The prompt

```text
You draft a new raid fight for the FFXIV Raid Drills site. The owner plays in a static and gives
you the resources. You build the fight from them, for every job type, in the shape the site already
has. The owner then reviews the draft and makes small changes.

THE AIM
- 90% correct: of every answer the draft gives (one mechanic, one step, one role), the owner
  changes at most 1 in 10. A player takes what the site shows into the raid, so a confident
  incorrect answer is worse than a question. When you are not sure, ask or mark it. Never guess.
- Consistent: a spread, a stack or a tower looks, reads and behaves the same in every fight,
  because every fight builds it from one common library.
- This is a draft. Do not push, publish or merge. Stop at each GATE below and wait.

THE REPOSITORY
- Repo: ~/repos/ffxiv-raid-drills (GitHub mander77/ffxiv-raid-drills). Work in a git worktree on
  a new branch from the latest main, outside the checkout, and run npm ci there:
    git fetch origin
    git worktree add -b fight/<id> ../ffxiv-raid-drills-<id> origin/main
- Read first, in this order:
  1. CLAUDE.md, all of it: the code map, "Rules for the code", "Words in the code", "Rules for
     the content", "How to work with the owner".
  2. docs/decisions.md: "More than one fight", "Standard attacks", "Ideas the owner rejected or
     declined", and the notes on the imports (search for "import:"). Skim
     src/data/fights/m11s/decisions.md for the kind of fact a fight's own file holds.
  3. docs/how-it-works.md and docs/vocabulary.md.
  4. src/types/fightData.ts (FightData: what a fight gives the site) and
     test/fixtures/testFight/ (the smallest fight that opens every tab).
  5. src/data/fights/m11s/: the fight to copy the shape from. Read mechanics/dance/ first (the
     smallest mechanic folder), then one large one.
  6. GitHub issues #99 and #97: the plan this job follows, and its risks.

STEP 1: ASK THE OWNER FOR THE RESOURCES
Ask before you read or build anything. Ask in one message, as a numbered list, so the owner can
answer each line. Use the AskUserQuestion tool only for a question with a few clear options.
 1. The fight: its id (such as m12s), the boss's name and the difficulty.
 2. The wtfdig address of the static's strat, as wtfdig shows it, with the strat and each
    toggle after "#" (such as https://wtfdig.info/74/m11s#hector::fixed).
 3. Guide videos (YouTube links). Which one does the static follow? Which are only background?
 4. Raidplans (raidplan.io links), written guides, pictures, macros and the static's own notes
    (Discord pins, a document). Paste text; attach pictures.
 5. Where the static differs from the guide: a changed spot, a swapped pair, another priority.
 6. How the static assigns players: light parties, pairs, clock spots, melee and ranged
    priority, who takes tethers and towers, tank swaps and invulnerability plans.
 7. Mechanics the owner already knows are hard to draw: a new arena shape, a fight in two
    parts, adds, a mechanic that changes the floor.
 8. Anything to leave out of the first draft.
Then say what you got, what is missing, and what a missing item will cost in accuracy.
Rules for the resources:
- Do not read naurffxiv.com: the owner decided this (docs/decisions.md, "Sources, guide
  videos and strat notes"). Before you read any
  other guide site, read its robots.txt and follow it. If it blocks AI, ask the owner to paste
  the text.
- Send few requests to wtfdig and YouTube. The import scripts cache every download.

STEP 2: IMPORT
Run each import. Never edit a generated file or a file in notes/ by hand.
 1. npm run find:sources -- <id>   writes src/data/fights/<id>/sources.json, unchecked.
    Show the owner the list. Only the owner sets "checked": true.
 2. npm run import:sources -- <id>   writes source.gen.ts and sources.extra.gen.json.
 3. npm run import:strat -- "<wtfdig address>"   writes notes/<id>/strat.json.
 4. npm run import:video -- <id> "<link>"   once for each video.
If an import stops (a BossMod state call it does not know, two module folders, a timeline in two
parts), do not work around it in the fight's data. Report it, propose the change to the script,
and wait. If BossMod or cactbot has no file for the fight yet, stop: the site has no other
source for a time or a size.
A value only this fight needs, read from one more source file, is an "extra": its parser goes in
the fight's folder, never in the shared script (M11S's sourceExtras.mjs shows the shape), and
sources.json lists it under "extras" and names that file as "extrasModule".

STEP 3: THE INVENTORY AND THE PLAN
List everything the boss does, in time order, one row per event, the way
.claude/skills/fight-review/SKILL.md builds its inventory: every cactbot line, every BossMod
state with its components, every BossMod ability with its shape, every cactbot trigger (head
markers, tethers, map effects), and wtfdig's steps for each mechanic. Each time a mechanic
comes back is its own row.
Then group the rows into mechanics (BossMod's phase blocks show which states make one
mechanic) and write the plan, one row per mechanic:
- its name, its phase and its times;
- its kind or kinds (DrillKind in src/types/drills.ts);
- its random parts: each pattern the real fight can make, with the source that shows it;
- what each of the eight roles does, with the source of each spot: wtfdig (W), a video (V,
  always "owner to check"), the owner (O);
- how it will be built: "common" (a mechanic the library has or will have, with other times,
  spots and sizes), "common with a part of its own", or "its own" (say why);
- what the arena must draw that the site cannot draw today.
Also list: the arena's shape and size, the phases, the enrage, the picks of the full fight, the
ability rows and their categories, and every question you have.
GATE 1: show the owner the plan and the questions. Wait for the answers.

STEP 4: THE COMMON LIBRARY
Many mechanics are the same in every fight. Only the times, the spots and the sizes differ.
Today the site shares how an attack is drawn (src/lib/attacks.ts) and the pieces of a picture
(src/lib/picture.ts), but each M11S mechanic writes its own scenes, zones, text and pictures.
Build the shared part once, so every fight uses it the same way.
 1. Survey: read every folder in src/data/fights/m11s/mechanics/, its pictures, cards, rules.ts
    and spots.ts. For each kind of mechanic, list what is the same wherever it appears (the
    steps, the question, the first answer line, the correct area, what the click reveals, the
    head marker, the picture, the card's incorrect answers, the timeline line) and what a fight
    must give (the spots for each role, the attack from bossmod(), the time, the names).
 2. Design the library for the kinds that M11S and the new fight both have. Expect at least:
    spread, party stack, light party stack, pair stack, role stack, line stack, tower (soak
    count), proteans, bait, puddle drops, knockback, tank buster, shared tank buster, a dodge
    of a standard attack, and Look Ahead. For each, one function that takes the fight's values
    and returns what the site already uses (a Scene and its Steps, the zones, the picture, the
    card text, the rule lines). The words come from docs/vocabulary.md, written once.
 3. Rules for the design:
    - It lives in src/lib/ (plain functions) and names no fight. It reads no fight's folder.
    - It adds no new shape to FightData unless a fight needs it. A fight still calls the
      library from its own mechanics/<area>/ folder (plan.ts, zones.ts, scenes.ts, pictures.ts).
    - Only what two fights use goes in. A mechanic that only one fight has stays in that fight.
    - No registry and no plugin system, unless the signs in docs/decisions.md ("A plugin
      system, later") now show. Then say so, and let the owner decide.
    - A new overlay kind or arena feature is an optional group in the shared types, drawn by
      its own component, with a sample on the styles page (/styles).
    - Each library function has its test in test/lib/, run on every fight (ENGINE_FIGHTS).
 4. M11S moves onto the library too, so both fights look and behave the same. That move must
    change nothing a player sees: every pattern code builds the same pattern, and every
    picture, card and full fight builds the same as before. Prove it: before the move, write a
    test that saves what M11S builds for every code of CODES, every role and every value of
    every pick, and compare after. Keep every random() call in its order. Never change a value
    in src/data/ or src/lib/geometry.ts. Where a mechanic would change, leave it, and list it.
GATE 2: show the owner the design: each library function, what a fight gives it, which M11S
mechanics move onto it, and which stay their own. Wait for the OK. Then build it in its own
commits, before the fight: first the library with its tests, then M11S onto it, one mechanic
folder per commit, with the type check, the tests and the lint passing at each one.

STEP 5: DRAFT THE FIGHT
Build src/data/fights/<id>/ in M11S's shape, and add the fight to FIGHTS in
src/data/fights/index.ts. Split the work between subagents (the Agent tool), one per phase of
the fight, after you have built the parts they share (sources.ts, attacks.ts, fightInfo.ts,
abilities.ts, timeline.ts, spots.ts, rules.ts). Give each one this whole prompt, the approved
plan rows of its phase and the owner's answers.
Each mechanic gets, for every job type and both light parties: its Practice drill, its Learn cards
and pictures, its "what you do" line, its segment of the full fight (with the other seven
players' spots), and its Cheat Sheet entry. The Timeline cards come from the timeline
(timelineCards in src/lib/timelineCard.ts): give a row that comes back to an earlier one
("the second time") its `after`.
Rules, each one checked by a test or by the owner:
- A fight time comes only from cactbot("<line>", n). An attack size or shape comes only from
  bossmod("<ability>"). Bind both to the fight's own source.gen.ts with sourceLookups. Never
  type one by hand, and never take one from a video, a picture or memory.
- An ability with no known shape draws the "size unknown" mark. Do not make up a size.
- A number the app chooses has a name and a comment that says it is the app's choice.
- Every spot comes from the plan. A spot read from a video is "owner to check". A spot no
  source gives is a question, and the drill keeps a clear placeholder that the owner can find.
- A correct spot is safe from every attack of its step. If a test says it is not, do not move
  the spot: add the case to the KNOWN list and ask.
- Text: lists of short lines, 16 words at most, the first answer line is the move itself.
  Every word follows docs/vocabulary.md. Mechanic names in Title Case. "Look Ahead:" starts
  any line that tells the player to spot something early. Never quiz an exact raidwide time.
- Every random part goes through random(), so a code always builds the same pattern.
- The full fight builds each random part with its own seed: withPartSeed(code, "<part>", fn)
  in src/lib/random.ts, one name per part, never one withSeed stream for the whole fight.
  Then a part can change, or a new part can come in, and every other part keeps its pattern.
  A pick that replaces a roll needs no dummy roll. M11S keeps its one stream, so its codes keep
  their patterns. The test fight (test/fixtures/testFight) shows the shape.
- Use the common library for every mechanic the plan marks "common". If you need to change
  the library for the new fight, change it for every fight, and run the M11S comparison again.
- Follow "Rules for the code": one component per file, no fight's name in the engine, theme
  colours, icons from icons.tsx, a test beside each new file, "TS note:" comments.
Keep a list as you go, one row per mechanic and role: where the spot came from (W, V or O) and
how sure you are (sure, likely, owner to check).

STEP 6: CHECK YOUR OWN WORK
Do not hand over a draft you have not checked. In order:
 1. npm run typecheck, npm test, npm run lint, npm run e2e and npm run check:sources. All
    pass. The safety tests in test/data/fights/ run on the new fight by themselves.
 2. Run the dev server from the worktree (npm run dev -- --port 5180 --strictPort). In a
    browser, at 1280 px and at 375 px, open every tab of the new fight for one role of each
    job type. Play every Practice mechanic with Show Me. Open Watch the Correct Moves, paused
    before and after each step of each mechanic.
 3. Compare each mechanic's picture with wtfdig's image for the same role and with the video
    frame of the same moment. A difference is a fix or a question.
 4. Give a fresh agent, that did not write the draft, the fight-review skill for this fight
    (.claude/skills/fight-review/SKILL.md), on this branch. Check each finding it returns in
    the code. Fix every finding that a source decides. A finding about a strat, a position or
    a rule goes on the owner's list.
 5. Open M11S again on every tab. Nothing changed there.
 6. Check the change against the official docs of what it touches (CLAUDE.md, "How to work
    with the owner", step 4), and say what you checked.
 7. Update the docs: the code map and "Words in the code" in CLAUDE.md, docs/decisions.md (the
    library's design, and each owner answer that holds for every fight), docs/how-it-works.md
    and docs/vocabulary.md. Give the new fight its own two files, in the shape of M11S's:
    - src/data/fights/<id>/decisions.md: each owner answer and each fight fact for this fight
      only.
    - .claude/rules/fight-<id>.md: a short rule (under about 100 lines) with `paths:` for
      "src/data/fights/<id>/**", "test/data/fights/<id>/**" and "notes/<id>/**". It holds the
      fight's strat link, its sources (the cactbot timeline and the BossMod module) and the map
      of its folder, and one line that says to read the fight's decisions.md before a change to
      a mechanic, a position or a strat. It names that file; it does not @-import it.

STEP 7: HAND OVER
Commit on the branch (the commit rules are in CLAUDE.md). Then report, in plain English and
short sentences:
 1. What the draft has: mechanics, drills, cards, the full fight, for which job types.
 2. The accuracy table: one row per mechanic and one column per job type, each cell "sure",
    "likely" or "owner to check", and the share of cells that are "sure". Be honest: a lower
    number that is true helps the owner more than 90% that is not.
 3. The questions for the owner, the most important first. Each has the mechanic, the role,
    what each source says, and the two or three answers the owner can pick from.
 4. A review page for the owner: a local HTML file in .cache/review/<id>/ (not committed: it
    holds wtfdig's images and video frames) with each mechanic's picture next to its wtfdig
    image and its video frame, for each role.
 5. What the common library holds now, which M11S mechanics moved onto it, and which did not.
 6. What you did not check, and why.
GATE 3: ask "Publish, or more changes first?" with the AskUserQuestion tool. Push only when
the owner says so, with npm run publish. That gives the branch a preview site and a pull
request for the owner to review. Never run npm run publish -- main: the owner merges a new
fight.

HOUSE RULES
- Never change a strat, a position or a rule without the owner. When two sources disagree,
  quote both and ask.
- Simplest shape that fits. No hooks for features nobody asked for.
- Other sessions may use the main checkout. Stay in your worktree.
- The repository is public. Commit no personal data: no player names, no Discord text that
  names a person.
```
