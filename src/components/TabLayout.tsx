import { Outlet, useLocation } from "react-router";
import { tabOf } from "../lib/tabs";
import { PageContainer } from "./PageContainer";

/** The layout every tab's page but Home opens with: its <main>, its one <h1> (the tab's name, for
    a screen reader only: the tab bar already shows it), the page width and the tab's one-line
    intro, then the page itself, which React Router draws in the <Outlet>. Each page draws its
    own <title> (PageTitle), as only the page knows what is on it. */
export function TabLayout() {
  const { pathname } = useLocation();
  const tab = tabOf(pathname);
  // App draws this layout only at a tab's route.
  if (!tab) throw new Error(`No tab at ${pathname}`);
  return (
    <main>
      <h1 className="sr-only">{tab.label}</h1>
      <PageContainer className="space-y-6 py-6">
        <p className="text-muted-foreground">{tab.lede}</p>
        <Outlet />
      </PageContainer>
    </main>
  );
}
