import type { ReactNode } from "react";

export interface BarBoxProps {
  children: ReactNode;
}

/** The box of a bar over a list, on Practice and in the run: what it says, then its buttons. */
export function BarBox({ children }: BarBoxProps) {
  return <div className="flex items-center gap-2 rounded-lg border bg-card py-1.5 pr-1.5 pl-3">{children}</div>;
}
