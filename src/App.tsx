// The app: the header, the page for the address, and the footer. React Router picks the page.
// Each tab has its page here, and so does the styles page, which the footer links to. Any other
// address opens Home. The tabs' pages belong to a fight: the address may start with the fight's
// id (/m11s/learn), and FightContext tells every component below which fight it is on.
// Home loads with the app. Every other page loads only when you first open it, from its own file.
import { lazy, Suspense, useMemo } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router";
import { FightGate } from "./components/FightGate";
import { Footer } from "./components/Footer";
import { Header } from "./components/Header";
import { ThemeProvider } from "./components/ThemeProvider";
import { Toaster } from "./components/ui/sonner";
import { TooltipProvider } from "./components/ui/tooltip";
import { FightContext, scopeOf } from "./fightScope";
import { useScrollToTopOnNewTab } from "./hooks/useScrollToTopOnNewTab";
import { useTheme } from "./hooks/useTheme";
import { HomePage } from "./pages/HomePage";

// TS note: import() loads a module when the code runs, not when the app starts, and Vite builds
// each such module into a file of its own. React's lazy wants a module whose default export is the
// component. The pages use named exports, so .then() picks the page out of its module.
const LearnPage = lazy(() => import("./pages/LearnPage").then((m) => ({ default: m.LearnPage })));
const PracticePage = lazy(() => import("./pages/PracticePage").then((m) => ({ default: m.PracticePage })));
const TimelinePage = lazy(() => import("./pages/TimelinePage").then((m) => ({ default: m.TimelinePage })));
const PressurePage = lazy(() => import("./pages/PressurePage").then((m) => ({ default: m.PressurePage })));
const CheatSheetPage = lazy(() => import("./pages/CheatSheetPage").then((m) => ({ default: m.CheatSheetPage })));
const StylesPage = lazy(() => import("./pages/StylesPage").then((m) => ({ default: m.StylesPage })));

export function App() {
  useScrollToTopOnNewTab();
  const { pathname } = useLocation();
  const { fight, base } = scopeOf(pathname);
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
              <Suspense fallback={<PageLoading />}>
                <Routes>
                  <Route path="/styles" element={<StylesPage />} />
                  {/* TS note: ":card?" is an optional part of the address, read with useParams().
                    ":fight?" makes each page work with and without the fight's id in front. */}
                  <Route path="/:fight?" element={<FightGate />}>
                    <Route index element={<HomePage />} />
                    <Route path="learn/:card?" element={<LearnPage />} />
                    <Route path="practice/:drill?/:code?" element={<PracticePage />} />
                    <Route path="timeline/:card?" element={<TimelinePage />} />
                    <Route path="pressure/:code?/:picks?" element={<PressurePage />} />
                    <Route path="sheet" element={<CheatSheetPage />} />
                  </Route>
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </div>
            <Footer />
          </div>
        </FightContext>
        <ThemedToaster />
      </TooltipProvider>
    </ThemeProvider>
  );
}

/** An empty space a screen tall while a page's file loads: no spinner, and the footer stays below
    the screen, where it is once the page draws. */
function PageLoading() {
  return <div className="min-h-dvh" aria-busy="true" />;
}

/** The toasts, such as "Link copied", in the light or dark mode on screen. shadcn's Toaster asks
    next-themes for the mode, which this site does not use, so the mode is passed in here. */
function ThemedToaster() {
  const { resolved } = useTheme();
  return <Toaster theme={resolved} />;
}
