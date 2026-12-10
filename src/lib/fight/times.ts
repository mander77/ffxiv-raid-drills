// The fight clock's times, in seconds.

// Each of these is the app's choice, not a fight time, unless its comment names a source.

/** With nothing on the floor, the run skips to this many seconds before the next mechanic. */
export const LEAD = 3;
/** How long a mechanic stays on the arena after its last hit. */
export const SEG_STAYS = 3;
/** The latest a step can be answered: this long before its hit. */
export const ASK_BEFORE_HIT = 0.1;
/** A moment just before a step's correct move or a mechanic's last hit: where a click on a step
    chip lands, and where the run waits once every step of a mechanic is answered. */
export const JUST_BEFORE = 0.05;
/** The run: how long the result of a finished mechanic shows after its last hit. */
export const RESULT_HOLD = 2;
/** The run: how long the result of a step shows before the next question. */
export const RESULT_SHOW = 1.2;
/** How long "Watch the boss" stays after he starts to turn, so you see the arrow swing. */
export const TELL_HOLD = 1;
/** How long the boss faces the way he lands after he jumps back to the middle, before he turns
    to face the tanks. No source gives it: cactbot's jump is instant, and BossMod does not model
    it. He cannot turn while he casts, so it is under the shortest wait before his next cast in
    M11S (1.9 s, 1:07.7 to Trophy Weapons). The owner's choice, 2026-12-10. */
export const LANDED_FOR = 1.5;
/** How long the boss's turn shows before a question (the turn itself takes half a second). */
export const TURN_SHOW = 0.6;
/** Watch the correct moves: how long a green answer stays on the floor after its hit. */
export const GREEN_FOR = 1.5;
/** Watch the correct moves: how long before its due time a look-ahead step is answered. */
export const LOOK_SHOW = 4;
/** The last seconds before a hit, when the prompt and the countdown ring turn red. */
export const URGENT = 3;
/** The longest a cast bar takes to fill. */
export const CAST_MAX = 10;

/* The casts coming up scroll up a list toward a "now" line, like cactbot's raidboss timeline set
   in motion: a cast shows once it is 30 seconds away (cactbot's default), turns "soon" in its last
   6 seconds (cactbot's default), and stays above the line for 2 seconds after it happens (the
   app's choice, so you see it go by). The cast bar keeps a cast that just happened for 0.7
   seconds (cactbot's default). */
export const CASTS_AHEAD = 30;
export const CASTS_SOON = 6;
export const CASTS_PAST = 2;
export const TIMELINE_KEEP = 0.7;
/** In the player, a click on a cast coming up goes this many seconds before it, so you see it
    come and go off. The app's choice. */
export const CAST_GO_LEAD = 3;
