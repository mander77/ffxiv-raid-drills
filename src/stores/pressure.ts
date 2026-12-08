// Your Challenge and Watch settings ("pressure" in the code, the Challenge tab's old name),
// kept in this browser: the seconds to decide in the quick round, whether
// the run stops at each new mechanic, the pattern picks of each fight, and the speed of
// Watch the correct moves.
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Choices, FightData } from "../types";

/** The seconds to decide that the quick round offers. */
export const DECIDE_SECONDS = [4, 6, 8, 10] as const;
// TS note: `(typeof X)[number]` is the type of one item of a const array: here 4 | 6 | 8 | 10.
export type DecideSeconds = (typeof DECIDE_SECONDS)[number];
/** The speeds of Watch the correct moves. */
export const SPEEDS = [0.5, 1, 1.5, 2] as const;
export type Speed = (typeof SPEEDS)[number];

interface PressureState {
  secs: DecideSeconds;
  /** The run pauses at each new mechanic, so you can look before the clock runs. */
  pauseAtMechanics: boolean;
  /** The pattern picks of each fight, by fight id, as saved. Each fight cleans its own picks when
      they are read (choicesOf), so the store needs no fight's data when it loads. */
  choices: Partial<Record<string, unknown>>;
  speed: Speed;
  setSecs: (secs: DecideSeconds) => void;
  setPauseAtMechanics: (pauseAtMechanics: boolean) => void;
  setChoices: (fight: string, choices: Choices) => void;
  setSpeed: (speed: Speed) => void;
}

const pick = <T>(list: readonly T[], v: unknown, d: T): T => (list.includes(v as T) ? (v as T) : d);

export const usePressureStore = create<PressureState>()(
  persist(
    (set) => ({
      secs: 6,
      pauseAtMechanics: false,
      choices: {},
      speed: 1,
      setSecs: (secs) => set({ secs }),
      setPauseAtMechanics: (pauseAtMechanics) => set({ pauseAtMechanics }),
      setChoices: (fight, choices) => set((st) => ({ choices: { ...st.choices, [fight]: choices } })),
      setSpeed: (speed) => set({ speed }),
    }),
    {
      name: "raid-drills-pressure",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ secs: s.secs, pauseAtMechanics: s.pauseAtMechanics, choices: s.choices, speed: s.speed }),
      // The shape of the saved data. merge checks each value, so saved data of another version
      // goes to merge as it is. Version 2 keeps the picks of each fight.
      version: 2,
      migrate: (saved) => saved,
      // A saved value the app does not know (an old or edited one) falls back to the default.
      merge: (saved, current) => {
        // Settings saved before the rename call pauseAtMechanics `stops`: read that too, so a
        // player keeps their setting.
        const s = (saved ?? {}) as Partial<PressureState> & { stops?: unknown };
        return {
          ...current,
          secs: pick(DECIDE_SECONDS, s.secs, current.secs),
          pauseAtMechanics: (s.pauseAtMechanics ?? s.stops) === true,
          choices: typeof s.choices === "object" && s.choices !== null ? s.choices : {},
          speed: pick(SPEEDS, s.speed, current.speed),
        };
      },
    },
  ),
);

/** Your saved picks for a fight, cleaned by the fight: anything it does not know is "random".
    Cleaning makes a new object each time, so read the saved picks with the store's selector and
    clean them in a useMemo, not in the selector. */
export const choicesOf = (saved: unknown, fight: FightData): Choices => fight.fullFight.clean(saved);
