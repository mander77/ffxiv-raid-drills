import { assert, test } from "vitest";
import { ROLE_STORAGE, useRoleStore } from "../../src/stores/role";

/** Load the role store from a saved value, as on a page load. */
async function loadSaved(role: unknown): Promise<string> {
  localStorage.setItem(ROLE_STORAGE.name, JSON.stringify({ state: { role } }));
  await useRoleStore.persist.rehydrate();
  return useRoleStore.getState().role;
}

test("a saved healer role comes back", async () => {
  assert.equal(await loadSaved("H2"), "H2");
  assert.equal(await loadSaved("H1"), "H1");
});

test("a saved value that is no role, or no role at all, falls back to H1", async () => {
  for (const saved of ["T1", "h2", "toString", 2, null]) assert.equal(await loadSaved(saved), "H1");
});
