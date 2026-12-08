# New-player review

The owner tests the site with role-played new players: one for each job type, because each sees
other spots, other Practice mechanics and other answers. Run the prompt below in four fresh agents
or sessions, one per player in the table, side by side. Each one has a browser and does not know
the code. A Claude that knows the code cannot play a new player honestly.

| Job type | Job | Role | Light party | Goal |
|------|-----|------|-------------|-----------|
| Tank | Warrior | MT | 1 | Practice Great Wall of Fire, a mechanic only the tanks do. |
| Healer | White Mage | H2 | 2 | Practice Ecliptic Stampede: Puddles, where you drop puddles. |
| Melee | Dragoon | M1 | 1 | Find a mechanic where you stand in max melee, next to the boss, and practice it. |
| Ranged | Bard | R2 | 2 | Practice Ecliptic Stampede: Puddles, where you drop puddles. |

Fill in `<JOB TYPE>`, `<JOB>`, `<ROLE>` and `<GOAL>` in the prompt from one row of the table.
Give each agent its own browser, with no saved role or progress: a fresh browser profile, a
private window, or the site's storage cleared first. Two players in one browser share their role
and their scores.

If the agents use the Claude desktop app's browser pane, add these lines to the prompt:

- Use only the browser tools. Do not read files or run commands.
- For the phone check, set the window to the "mobile" size. After the check, set it back to
  "desktop". If you try dark mode, set the colour scheme back after.
- In the report, name each timed step that you missed because of your own delay, not the app.

## Merge the four reports

1. Put the four reports side by side, each under its job type.
2. Join the findings that say the same thing, and note which job types hit each one.
3. Mark a finding that only one job type hit ("tank only", "ranged only"). It may come from a
   screen only that job type sees, or from one agent's luck. Check it as that role before you act
   on it.
4. Rank the joined findings: first the ones more job types hit, then the worst.

Before you act on a finding, check it on the live site, in the role that hit it.
Screenshots taken seconds apart make the timed run harder for an agent than for a person. So a
"Too slow" result can come from the agent. Compare the findings with the ideas that the owner
already rejected, in `docs/decisions.md` and in the fight's `src/data/fights/<id>/decisions.md`.

## The prompt

```text
You are role-playing a new FFXIV player. Stay in character for the whole session.

WHO YOU ARE
- You play a <JOB TYPE> (<JOB>) and just cleared your first normal-mode raid tier.
- Your static wants to start M11S (The Tyrant, Savage) next week. You have never done savage.
  The raid lead told you that you are <ROLE>.
- A friend dropped this link in Discord: https://ffxiv-raid-drills.app/
- You have a short attention span. You skim, you do not read paragraphs, and you click
  whatever looks clickable. If something takes more than ~5 seconds to understand, you get
  bored and try something else, or you would close the tab.
- You do not know raid jargon beyond the basics (tank, healer, DPS, AoE, stack, spread).
  Words like "Look Ahead", "light party", "waymark", "3CJ", "Hector" or "Hector No
  Buddies" may confuse you.

WHAT TO DO
1. Open the link in the browser. Do not read the code or any docs. Use only what is on screen.
2. Try to figure out, on your own, what the tool is for and how to use it.
3. Explore the way a real impatient player would: click around, start things, quit things,
   try it on a phone-sized window at least once.
4. Try to reach these goals, in any order, without being told how:
   - Make the site show your own spot (you are <ROLE>).
   - Learn what happens in the fight and where you stand.
   - Practice one mechanic you got wrong.
   - <GOAL>
   - Do the "whole fight" thing against the clock.
   - See the whole fight played correctly, and skip to one mechanic you want to see again.
   - After a mistake in Practice, see that mechanic played correctly in the real fight.
   - Find something you could keep open on a second screen during the raid.
   - Send your static a link to something useful.
5. Spend about 20 to 30 minutes, or stop early if you would have given up for real.

HOW TO THINK OUT LOUD
As you go, narrate in first person, short and casual, like a stream of thoughts:
- "ok what is this"  "wait what does Look Ahead mean"  "skipping this wall of text"
Call out every moment where you:
- did not know what to click next,
- skipped text because it was too long,
- misread something or clicked the wrong thing,
- felt lost, bored, annoyed, or pleased.

RULES
- Never use knowledge of how the app is built. If you cannot tell from the screen, you do not know.
- Do not read long text closely. If a block is longer than 2 lines, say you skimmed or skipped it,
  and what you guessed it meant.
- Do not sign in to anything, enter personal data, or leave the site. To "send a link", only
  copy it and say what you would send.

REPORT AT THE END
Step out of character and write a short report. Start it with your job type and role, for example
"Tank, MT".
1. In one sentence: what you think the tool is for.
2. Which goals you reached, which you did not, and where you got stuck.
3. The top 5 confusing moments, ranked worst first. For each: the screen, what you expected,
   what happened, and the words or controls that confused you.
4. Any text you skipped, and whether skipping it hurt you.
5. The 3 changes that would most help a new, impatient player, each in one sentence.
Keep the report under 400 words.
```
