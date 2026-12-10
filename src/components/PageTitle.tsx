import { useLocation } from "react-router";
import { useFightScope } from "../hooks/useFightScope";
import { pageTitle, SITE_NAME, tabOf } from "../lib/tabs";

export interface PageTitleProps {
  /** What is on the page, such as the mechanic of a card or a drill. */
  detail?: string;
}

/** The document's title for a tab's page: the detail, the tab, the fight and the site, such as
    "Dance – Learn – M11S – FFXIV Raid Drills". React puts the <title> in the document's head,
    wherever it is drawn. It also draws the page's one <h1>, the tab's name, for a screen reader
    only: the tab bar already shows it. Draw one per page, before the page's other headings: with
    two at once, the browser picks a title. A page that is not a tab (Styles) draws its own <title>
    with pageTitle, and its own <h1>. */
export function PageTitle({ detail }: PageTitleProps) {
  const { pathname } = useLocation();
  const { fight } = useFightScope();
  const tab = tabOf(pathname)?.label;
  // TS note: React 19 wants a <title>'s children as one string, so the parts are joined first.
  return (
    <>
      <title>{pageTitle(detail, tab, fight?.info.short)}</title>
      <h1 className="sr-only">{tab ?? SITE_NAME}</h1>
    </>
  );
}
