// The app: the header, the page for the address, and the footer. React Router picks the page.
// Each tab has its page here, and so does the styles page, which the footer links to. Any other
// address opens Home. The tabs' pages belong to a fight: the address may start with the fight's
// id (/m11s/learn), and FightContext tells every component below which fight it is on.
// Home loads with the app. Every other page loads only when you first open it, from its own file.
import { lazy, type ReactNode, Suspense, useMemo } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router";
import { FightGate } from "./components/FightGate";
import { Footer } from "./components/Footer";
import { Header } from "./components/Header";
import { PageErrorBoundary } from "./components/PageErrorBoundary";
import { TabLayout } from "./components/TabLayout";
import { ThemeProvider } from "./components/ThemeProvider";
import { Toasts } from "./components/Toasts";
import { TooltipProvider } from "./components/ui/tooltip";
import { useScrollToTopOnNewTab } from "./hooks/useScrollToTopOnNewTab";
import { FightContext, scopeOf, withoutFight } from "./lib/fightScope";
import { TABS, type TabPath } from "./lib/tabs";
import { HomePage } from "./pages/HomePage";

// TS note: import() loads a module when the code runs, not when the app starts, and Vite builds
// each such module into a file of its own. React's lazy wants a module whose default export is the
// component. The pages use named exports, so .then() picks the page out of its module.
/** Each fight page's file, by the first part of its address. App starts the address's page file
    beside the fight's data (FightGate), not after it; lazy() then finds it loaded or on its way.
    A second import() of a module gives the same module, so starting it twice costs nothing. */
const PAGE_LOADS = {
  watch: () => import("./pages/WatchPage").then((m) => ({ default: m.WatchPage })),
  learn: () => import("./pages/LearnPage").then((m) => ({ default: m.LearnPage })),
  practice: () => import("./pages/PracticePage").then((m) => ({ default: m.PracticePage })),
  challenge: () => import("./pages/ChallengePage").then((m) => ({ default: m.ChallengePage })),
  sheet: () => import("./pages/CheatSheetPage").then((m) => ({ default: m.CheatSheetPage })),
};
const WatchPage = lazy(PAGE_LOADS.watch);
const LearnPage = lazy(PAGE_LOADS.learn);
const PracticePage = lazy(PAGE_LOADS.practice);
const ChallengePage = lazy(PAGE_LOADS.challenge);
const CheatSheetPage = lazy(PAGE_LOADS.sheet);
const StylesPage = lazy(() => import("./pages/StylesPage").then((m) => ({ default: m.StylesPage })));

/** Each tab's page. A tab with no page here does not type check. */
const TAB_PAGES: Record<TabPath, ReactNode> = {
  "/": <HomePage />,
  "/watch": <WatchPage />,
  "/learn": <LearnPage />,
  "/practice": <PracticePage />,
  "/challenge": <ChallengePage />,
  "/sheet": <CheatSheetPage />,
};

/** Starts loading the page file of a fight address, if it has one: "/m11s/practice/..." starts
    PracticePage's. Home is in the app's own file. */
function startPageLoad(pathname: string): void {
  const page = withoutFight(pathname).split("/")[1];
  // TS note: `in` checks for the key and narrows `page` to one of PAGE_LOADS's keys.
  // A file that fails to load fails again in lazy(), which shows the page's Reload button.
  if (page in PAGE_LOADS) PAGE_LOADS[page as keyof typeof PAGE_LOADS]().catch(() => {});
}

export function App() {
  useScrollToTopOnNewTab();
  const { pathname } = useLocation();
  const { fight, base } = scopeOf(pathname);
  // Before FightGate waits for the fight's data, so both files load at once. Loading a module is
  // safe to start while drawing, like react-dom's preloadModule: it changes nothing on screen.
  startPageLoad(pathname);
  // One scope object for each fight and base, so the components that read it only draw again
  // when the fight changes, not on each new address.
  const value = useMemo(() => ({ fight, base }), [fight, base]);
  return (
    // Light and dark mode. index.html sets the mode before the page draws, so it never flashes light.
    <ThemeProvider>
      {/* One provider for every tooltip on the page, as shadcn/ui asks. */}
      <TooltipProvider>
        {/* The footer stays at the bottom of the screen on a short page. */}
        <FightContext value={value}>
          <div className="flex min-h-dvh flex-col">
            <Header />
            <div className="flex-1">
              {/* PageLoading shows while a page's file loads. When you change tabs, the router
                  changes the address in a transition, so the old page stays up until the new one
                  is ready: only the first page of a visit can show PageLoading. */}
              {/* A page whose file or fight did not load shows a Reload button, not a blank page. */}
              <PageErrorBoundary resetKey={pathname}>
                <Suspense fallback={<PageLoading />}>
                  <Routes>
                    <Route path="/styles" element={<StylesPage />} />
                    {/* ":fight?" makes each page work with and without the fight's id in front. */}
                    <Route path="/:fight?" element={<FightGate />}>
                      <Route index element={TAB_PAGES["/"]} />
                      {/* A route with no path is a layout: every tab but Home draws inside TabLayout.
                          Each tab's route pattern is in lib/tabs.ts. */}
                      <Route element={<TabLayout />}>
                        {/* TS note: `"route" in t` narrows t to the tabs that have a route. */}
                        {TABS.map((t) => "route" in t && <Route key={t.path} path={t.route} element={TAB_PAGES[t.path]} />)}
                      </Route>
                    </Route>
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </Suspense>
              </PageErrorBoundary>
            </div>
            <Footer />
          </div>
        </FightContext>
        <Toasts />
      </TooltipProvider>
    </ThemeProvider>
  );
}

/** An empty space a screen tall while a page's file loads: no spinner, and the footer stays below
    the screen, where it is once the page draws. */
function PageLoading() {
  return <div className="min-h-dvh" aria-busy="true" />;
}
