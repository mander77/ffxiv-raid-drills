// Your party role (one you can pick, such as H1), kept in this browser.
// TS note: Zustand keeps app state outside the components. `create` makes a hook, useRoleStore,
// that a component calls to read the state; the component draws again when what it read changes.
// Code outside React reads it with useRoleStore.getState() and listens with subscribe().
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { isReadyRole, type ReadyRole } from "../lib/party";

/** Where the role is saved in localStorage, and the version of the saved shape. The browser
    tests save a role with them. */
export const ROLE_STORAGE = { name: "raid-drills-role", version: 1 } as const;

interface RoleState {
  role: ReadyRole;
  setRole: (role: ReadyRole) => void;
}

// TS note: create<RoleState>()(...) has two calls on purpose: the first fixes the type, the second
// takes the store. It is how Zustand types a store with middleware such as persist.
export const useRoleStore = create<RoleState>()(
  // persist saves the state in localStorage under ROLE_STORAGE.name and reads it back on load.
  persist(
    (set) => ({
      role: "H1",
      setRole: (role) => set({ role }),
    }),
    {
      name: ROLE_STORAGE.name,
      storage: createJSONStorage(() => localStorage),
      // Save only the role, not the function.
      partialize: (s) => ({ role: s.role }),
      // A saved value that is not a role you can pick (an old or edited one) falls back to H1.
      merge: (saved, current) => {
        const role = (saved as Partial<RoleState> | undefined)?.role;
        return { ...current, role: isReadyRole(role) ? role : "H1" };
      },
      // The shape of the saved data. merge checks each value, so saved data of another version
      // goes to merge as it is.
      version: ROLE_STORAGE.version,
      migrate: (saved) => saved,
    },
  ),
);
