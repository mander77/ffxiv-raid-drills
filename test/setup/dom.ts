// Every test that draws React (the "dom" project in vite.config.ts) starts here. Testing Library
// removes the drawn page after each test only when the test runner has global hooks, and Vitest
// has none (no `globals`), so it is done here, once.
import { cleanup, configure } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(cleanup);

// How long findBy and waitFor wait before they fail: 5 seconds, not Testing Library's 1. The
// slowest test files start first (test/sequencer.ts), so a page test can run while they fill
// every core, and a page that loads on first open (React.lazy) can take over a second to show.
// A wait that finds its element still returns at once.
configure({ asyncUtilTimeout: 5000 });
