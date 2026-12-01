// The toasts, such as "Link copied" (shadcn/ui Sonner). Sonner loads with the first toast, not
// with the page: toastSuccess tells Toasts to draw the Toaster, then loads sonner and sends it.
import { create } from "zustand";

interface ToastState {
  /** True once a toast was sent: from then on Toasts draws the Toaster. */
  wanted: boolean;
}

export const useToastStore = create<ToastState>()(() => ({ wanted: false }));

/** Shows a toast that says something worked. Sonner keeps a toast sent before its Toaster is drawn
    and shows it once the Toaster is there, so it does not matter which of the two loads first. */
export async function toastSuccess(message: string): Promise<void> {
  useToastStore.setState({ wanted: true });
  const { toast } = await import("sonner");
  toast.success(message);
}
