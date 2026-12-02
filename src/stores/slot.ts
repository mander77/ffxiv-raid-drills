// Your party slot (one you can pick, such as H1), kept in this browser.
// TS note: Zustand keeps app state outside the components. `create` makes a hook, useSlotStore,
// that a component calls to read the state; the component draws again when what it read changes.
// Code outside React reads it with useSlotStore.getState() and listens with subscribe().
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { isReadySlot, type ReadySlot } from "../lib/party";

interface SlotState {
  slot: ReadySlot;
  setSlot: (slot: ReadySlot) => void;
}

// TS note: create<SlotState>()(...) has two calls on purpose: the first fixes the type, the second
// takes the store. It is how Zustand types a store with middleware such as persist.
export const useSlotStore = create<SlotState>()(
  // persist saves the state in localStorage under "raid-drills-slot" and reads it back on load.
  persist(
    (set) => ({
      slot: "H1",
      setSlot: (slot) => set({ slot }),
    }),
    {
      name: "raid-drills-slot",
      storage: createJSONStorage(() => localStorage),
      // Save only the slot, not the function.
      partialize: (s) => ({ slot: s.slot }),
      // A saved value that is not a slot you can pick (an old or edited one) falls back to H1.
      merge: (saved, current) => {
        const slot = (saved as Partial<SlotState> | undefined)?.slot;
        return { ...current, slot: isReadySlot(slot) ? slot : "H1" };
      },
      // The shape of the saved data. merge checks each value, so saved data of another version
      // goes to merge as it is.
      version: 1,
      migrate: (saved) => saved,
    },
  ),
);
