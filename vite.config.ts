import { existsSync, readdirSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import type { FightInfo } from "./src/types/fightData.ts";
import { LongestFirst } from "./test/sequencer.ts";

/** Each fight's short name, from its fightInfo.ts, in the order of the fight folders. The config
    reads only these small files, not the fights' data. */
const FIGHTS_DIR = fileURLToPath(new URL("./src/data/fights", import.meta.url));
const shortNames: string[] = [];
/** The fight folders with a fightInfo.ts: the site's fights. */
const fightIds: string[] = [];
for (const dir of readdirSync(FIGHTS_DIR).sort()) {
  if (!existsSync(`${FIGHTS_DIR}/${dir}/fightInfo.ts`)) continue;
  fightIds.push(dir);
  const { FIGHT_INFO }: { FIGHT_INFO: FightInfo } = await import(pathToFileURL(`${FIGHTS_DIR}/${dir}/fightInfo.ts`).href);
  shortNames.push(FIGHT_INFO.short);
}

/** Writes the fights' short names into the page title in index.html, before Vite reads the page.
    The title stays in the HTML file, so link previews show it without running the app. */
function fightTitle(): Plugin {
  return {
    name: "fight-title",
    transformIndexHtml: { order: "pre", handler: (html) => html.replaceAll("%FIGHT_SHORT%", shortNames.join(", ")) },
  };
}

/** The font files the first screen draws with: the Latin files of the two fonts in src/main.tsx. */
const FIRST_SCREEN_FONTS = [/^assets\/source-sans-3-latin-wght-normal-.+\.woff2$/, /^assets\/saira-condensed-latin-600-normal-.+\.woff2$/];

/** Adds a preload link for each first-screen font to the built page, so the browser fetches the
    fonts with the page and not only after it has run the JavaScript and read the CSS. The build
    gives the files hashed names, so the links come from the bundle. `npm run dev` gets none. */
function preloadFonts(): Plugin {
  return {
    name: "preload-fonts",
    transformIndexHtml: (_html, { bundle }) => {
      const files = Object.keys(bundle ?? {}).filter((file) => FIRST_SCREEN_FONTS.some((font) => font.test(file)));
      // A renamed font file would drop its preload without a word, so the build stops instead.
      if (bundle && files.length !== FIRST_SCREEN_FONTS.length) {
        throw new Error(`preload-fonts: expected ${FIRST_SCREEN_FONTS.length} font files, found: ${files.join(", ")}`);
      }
      return files.map((file) => ({
        tag: "link",
        attrs: { rel: "preload", href: `/${file}`, as: "font", type: "font/woff2", crossorigin: "" },
        injectTo: "head",
      }));
    },
  };
}

/** With one fight, adds a modulepreload link for its data's file (and the files it imports) to
    the built page. Every page of the site needs that fight's data, so the browser fetches it with
    the page, and not only after it has run the app's JavaScript (FightGate's loadFight). With more
    fights, the address says which one, so the page loads none early. `npm run dev` gets none. */
function preloadFight(): Plugin {
  return {
    name: "preload-fight",
    transformIndexHtml: (_html, { bundle }) => {
      if (!bundle || fightIds.length !== 1) return [];
      const entry = `/src/data/fights/${fightIds[0]}/index.ts`;
      const chunk = Object.values(bundle).find((c) => c.type === "chunk" && c.facadeModuleId?.replaceAll("\\", "/").endsWith(entry));
      // A fight that no longer builds into its own file would drop its preload without a word.
      if (chunk?.type !== "chunk") throw new Error(`preload-fight: no file for ${entry}`);
      // The files it imports, but the app's own first file, which the page loads already.
      const files = [chunk.fileName, ...chunk.imports.filter((file) => !(bundle[file]?.type === "chunk" && bundle[file].isEntry))];
      return files.map((file) => ({ tag: "link", attrs: { rel: "modulepreload", crossorigin: "", href: `/${file}` }, injectTo: "head" }));
    },
  };
}

/** The tests that draw React or use the browser's storage and DOM: they run in happy-dom. */
const DOM_TESTS = [
  "test/**/*.test.tsx",
  "test/stores/*.test.ts",
  "test/lib/dom.test.ts",
  "test/lib/share.test.ts",
  "test/lib/reloadOnce.test.ts",
];

export default defineConfig({
  // React (JSX and fast refresh in `npm run dev`), Tailwind CSS, the fight's name in the title,
  // the font preloads and the fight's preload.
  plugins: [react(), tailwindcss(), fightTitle(), preloadFonts(), preloadFight()],
  // "@/components/ui/button" means src/components/ui/button. shadcn/ui writes its imports this way.
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  // Asset paths from the domain root (/assets/...). The app uses real paths such as /learn/<card>,
  // so a relative path (./assets/...) would point inside that path and not find the files.
  base: "/",
  // The build also lists its files in dist/.vite/manifest.json, for npm run check:bundle.
  build: { manifest: true },
  test: {
    // Unit and component tests. The Playwright browser tests in e2e/ run with `npm run e2e`.
    // Two projects: "dom" draws React in happy-dom (a page without a browser), "node" is the rest.
    // Each one gets the root's options, and its setupFiles after the root's.
    projects: [
      { test: { name: "node", include: ["test/**/*.test.{ts,tsx}"], exclude: DOM_TESTS } },
      { test: { name: "dom", include: DOM_TESTS, environment: "happy-dom", setupFiles: ["test/setup/dom.ts"] } },
    ],
    // The longest files first, from both projects together (test/sequencer.ts).
    sequence: { sequencer: LongestFirst },
    // The same random numbers in every run (test/setup/random.ts).
    setupFiles: ["test/setup/random.ts"],
    // A change to one of these files runs every test, even with --changed (npm run test:changed):
    // the build and test config, the packages, and the test helpers (test/*.ts and test/*.tsx but
    // the tests there, test/setup/, test/fixtures/). The first two are Vitest's own defaults.
    forceRerunTriggers: [
      "**/package.json",
      "**/{vitest,vite}.config.*",
      "**/package-lock.json",
      "**/tsconfig*.json",
      "**/test/!(*.test).{ts,tsx}",
      "**/test/setup/**",
      "**/test/fixtures/**",
    ],
    // Many tests check every role and every pattern in one loop: 1 to 4 seconds on a fast computer,
    // twice that on a busy CI runner, past Vitest's default of 5 seconds. The few longest ones set
    // MANY_FIGHTS_TIMEOUT (test/m11s.ts) instead.
    testTimeout: 20_000,
  },
});
