import type { CSSProperties, ReactNode, Ref } from "react";
import { cn } from "@/lib/utils";

export interface StickyBarProps {
  children: ReactNode;
  /** False: a plain box, which does not stick. */
  stick?: boolean;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<HTMLDivElement>;
}

/** Holds a prompt bar. Below lg it sticks to the top of the screen while the page scrolls (the
    header scrolls away there), on a band of the page's colour, so the question and its buttons stay
    in view and nothing shows through. A sticky box stays only inside its parent: put it straight in
    the box that holds everything it asks about. */
export function StickyBar({ children, stick = true, className, style, ref }: StickyBarProps) {
  return (
    <div
      ref={ref}
      className={cn(stick && "max-lg:sticky max-lg:top-0 max-lg:z-10 max-lg:bg-background max-lg:py-2", className)}
      style={style}
    >
      {children}
    </div>
  );
}
