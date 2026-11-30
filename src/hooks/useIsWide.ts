import { useMediaQuery } from "./useMediaQuery";

/** Tailwind's lg breakpoint (64rem, 1024 px), the width where the wide layouts start. Use it
    where code, not a class name, needs to know the width. */
export const WIDE_QUERY = "(min-width: 64rem)";

/** True on a wide screen: Tailwind's lg breakpoint and up, the same width as the lg: classes. */
export function useIsWide(): boolean {
  return useMediaQuery(WIDE_QUERY);
}
