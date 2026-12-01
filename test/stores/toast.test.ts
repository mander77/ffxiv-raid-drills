import { assert, beforeEach, test } from "vitest";
import { toastSuccess, useToastStore } from "../../src/stores/toast";

beforeEach(() => {
  useToastStore.setState({ wanted: false });
});

test("no Toaster is wanted until the first toast", async () => {
  assert.isFalse(useToastStore.getState().wanted);
  await toastSuccess("Link copied");
  assert.isTrue(useToastStore.getState().wanted);
});
