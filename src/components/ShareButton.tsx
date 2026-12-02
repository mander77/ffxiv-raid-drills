import { Button } from "@/components/ui/button";
import { shareLink } from "../lib/share";
import { toastSuccess } from "../stores/toast";
import { ShareIcon } from "./icons";

/** Share in the header shares the address of the page you are on (see share.ts). When the link
    goes to the clipboard, a toast says so (shadcn/ui Sonner; see stores/toast.ts). */
export function ShareButton() {
  async function handleClick(): Promise<void> {
    if ((await shareLink()) === "copied") await toastSuccess("Link copied");
  }

  return (
    <Button variant="header" size="sm" title="Share a link to this page as it is now" onClick={handleClick}>
      <ShareIcon aria-hidden="true" />
      Share
    </Button>
  );
}
