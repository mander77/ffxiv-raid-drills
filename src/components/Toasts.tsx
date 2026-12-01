import { lazy, Suspense } from "react";
import { useTheme } from "../hooks/useTheme";
import { useToastStore } from "../stores/toast";

// The Toaster, with sonner, loads only when the first toast is sent (see stores/toast.ts).
const Toaster = lazy(() => import("./ui/sonner").then((m) => ({ default: m.Toaster })));

/** The toasts, such as "Link copied", in the light or dark mode on screen; nothing before the
    first toast. shadcn's Toaster asks next-themes for the mode, which this site does not use, so
    the mode is passed in here. */
export function Toasts() {
  const { resolved } = useTheme();
  const wanted = useToastStore((s) => s.wanted);
  if (!wanted) return null;
  return (
    <Suspense fallback={null}>
      <Toaster theme={resolved} />
    </Suspense>
  );
}
