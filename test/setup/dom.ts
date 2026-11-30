// Every test that draws React (the "dom" project in vite.config.ts) starts here. Testing Library
// removes the drawn page after each test only when the test runner has global hooks, and Vitest
// has none (no `globals`), so it is done here, once.
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(cleanup);
