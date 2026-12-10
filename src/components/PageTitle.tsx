import { useLocation } from "react-router";
import { useFightScope } from "../hooks/useFightScope";
import { pageTitle, tabOf } from "../lib/tabs";

export interface PageTitleProps {
  /** What is on the page, such as the mechanic of a card or a drill. */
  detail?: string;
}

/** The document's title for a tab's page: the detail, the tab, the fight and the site, such as
    "Dance – Learn – M11S – FFXIV Raid Drills". React puts the <title> in the document's head,
    wherever it is drawn. Draw one per page: with two at once, the browser picks a title. The
    page's <h1> is apart: TabLayout draws it for the tabs, Home its own. A page that is not a tab
    (Styles) draws its own <title> with pageTitle. */
export function PageTitle({ detail }: PageTitleProps) {
  const { pathname } = useLocation();
  const { fight } = useFightScope();
  // TS note: React 19 wants a <title>'s children as one string, so the parts are joined first.
  return <title>{pageTitle(detail, tabOf(pathname)?.label, fight?.info.short)}</title>;
}
