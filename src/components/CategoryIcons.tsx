import { cn } from "@/lib/utils";
import { CATEGORY_ICON, CATEGORY_TEXT } from "../lib/categoryStyle";
import type { Category } from "../types";

// TS note: a component's props get a named interface, `<Name>Props`, like a parameter class in C#.
// A call that leaves out a prop, or gives the wrong type, is a compile error.
export interface CategoryIconsProps {
  cats: readonly Category[];
  /** Classes for the group of icons, such as its margin. Each icon is 16 px. */
  className?: string;
  /** Draw the icons in the text colour, not their categories' colours: for a label on a dark or
      light fill, where some category colours would not show. */
  plain?: boolean;
}

// TS note: a React component is a function that takes one object, its props, and returns JSX.
// `{ cats, className, plain = false }: CategoryIconsProps` takes the props apart and gives plain a
// default.
/** The icons of a timeline row, one per ability category, each in its category's colour. A row with
    no category shows none. The names beside them are the text a screen reader reads. */
export function CategoryIcons({ cats, className, plain = false }: CategoryIconsProps) {
  if (!cats.length) return null;
  return (
    <span className={cn("inline-flex flex-none items-center gap-0.5 align-middle", className)} aria-hidden="true">
      {/* TS note: `{...}` inside JSX runs TypeScript. Each item of a list gets a `key`, so React can
          match it up when the list changes. */}
      {cats.map((c) => {
        const Icon = CATEGORY_ICON[c];
        return <Icon key={c} className={cn("size-4", !plain && CATEGORY_TEXT[c])} />;
      })}
    </span>
  );
}
