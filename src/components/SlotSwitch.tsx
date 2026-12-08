import { type ComponentProps, type MouseEvent, type ReactNode, useEffect, useState } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useTimeout } from "@/hooks/useTimeout";
import { cn } from "@/lib/utils";
import { isReadySlot, partyOf, ROLES, slotName } from "../lib/party";
import { useSlotStore } from "../stores/slot";
import type { Role } from "../types";

/** How long the "not yet available" tip stays after a tap. */
const SOON_MS = 2000;

export interface SlotSwitchProps {
  className?: string;
}

/** The role switch: one box named Role, with the role you are, such as H1, on its border beside
    the name, as raid guides use the word. Inside, the two parts that make it: the job type (Tank,
    Healer, Melee or Ranged), then the light party (1 or 2), which wtfdig calls the group. A job type with no drills yet shows greyed out, and a tip says so when
    you point at it, move to it with Tab, or tap it. On a narrow screen the job types show as
    letters, so the box fits on one row beside the tab button. */
export function SlotSwitch({ className }: SlotSwitchProps) {
  // TS note: useSlotStore(s => s.slot) reads one value from the store. The component draws again
  // only when that value changes.
  const slot = useSlotStore((s) => s.slot);
  const setSlot = useSlotStore((s) => s.setSlot);
  const me = partyOf(slot);

  // The role whose tip shows, if any.
  const [tip, setTip] = useState<Role | null>(null);
  const later = useTimeout();

  // A tap has no hover, so a click keeps the tip for a while.
  function handleSoonClick(e: MouseEvent, role: Role): void {
    // Keep the pick as it is: this role is not ready.
    e.preventDefault();
    setTip(role);
    later(() => setTip(null), SOON_MS);
  }

  // The tip sits on the screen, not in the page, so it goes when the page scrolls.
  useEffect(() => {
    const hide = (): void => setTip(null);
    window.addEventListener("scroll", hide, { passive: true });
    return () => window.removeEventListener("scroll", hide);
  }, []);

  return (
    <div className={cn("flex justify-end", className)}>
      {/* One box for the whole role (owner's choice), with its name and your role set into the top
          border, so they take no width and the row stays about as tall as the tabs. A thin line
          parts the job type and the light party. */}
      <BandGroup label="Role" value={slot}>
        {/* A small gap between the buttons, so each one keeps its own rounded corners. */}
        <ToggleGroup
          type="single"
          size="sm"
          spacing={0.5}
          value={me.role}
          aria-label="Job Type"
          onValueChange={(v) => {
            // A click on the picked role gives no value: keep it. Your light party stays.
            const role = ROLES.find((r) => r.role === v)?.role;
            if (!role) return;
            const next = slotName({ lp: me.lp, role });
            if (isReadySlot(next)) setSlot(next);
          }}
        >
          {ROLES.map(({ role, short, ready }) => {
            const text = (
              <>
                <span className="max-md:hidden">{role}</span>
                <span className="md:hidden">{short}</span>
              </>
            );
            if (ready)
              return (
                <BandToggleItem key={role} value={role} aria-label={role}>
                  {text}
                </BandToggleItem>
              );
            return (
              <Tooltip key={role} open={tip === role} onOpenChange={(open) => setTip(open ? role : null)}>
                <TooltipTrigger asChild>
                  <BandToggleItem
                    value={role}
                    aria-label={role}
                    aria-disabled="true"
                    className="cursor-not-allowed opacity-60"
                    onClick={(e) => handleSoonClick(e, role)}
                  >
                    {text}
                  </BandToggleItem>
                </TooltipTrigger>
                <TooltipContent side="bottom">{role} drills: not yet available</TooltipContent>
              </Tooltip>
            );
          })}
        </ToggleGroup>
        <BandDivider />
        <ToggleGroup
          type="single"
          size="sm"
          spacing={0.5}
          value={String(me.lp)}
          aria-label="Light Party"
          // A click on the group you have already picked gives "", which keeps it.
          onValueChange={(v) => {
            if (!v) return;
            const next = slotName({ lp: v === "2" ? 2 : 1, role: me.role });
            if (isReadySlot(next)) setSlot(next);
          }}
        >
          {([1, 2] as const).map((lp) => (
            <BandToggleItem key={lp} value={String(lp)} title={slotName({ lp, role: me.role })} className="min-w-7">
              {lp}
            </BandToggleItem>
          ))}
        </ToggleGroup>
      </BandGroup>
    </div>
  );
}

/** A thin upright line between the parts of the role box. */
function BandDivider() {
  return <span aria-hidden="true" className="mx-1 h-4 w-px bg-header-foreground/40" />;
}

interface BandGroupProps {
  label: string;
  /** What the switch is set to, on a badge beside its name. */
  value: string;
  children: ReactNode;
}

/** The box round the role switch on the header's band, with its name and value set into its top
    border (a fieldset and its legend, the standard labelled group: a screen reader reads both as
    the group's name, "Role H1"). They sit half on the line, so they can be a readable size and
    add only half their height to the box. */
function BandGroup({ label, value, children }: BandGroupProps) {
  return (
    <fieldset className="rounded-md border border-header-foreground/40 px-1 pb-0.5">
      <legend className="mb-0.5 flex items-center gap-1 px-1 text-xs leading-none font-medium">
        {label}
        <span className="rounded-sm bg-highlight px-1 py-0.5 font-bold text-highlight-foreground">{value}</span>
      </legend>
      <div className="flex items-center">{children}</div>
    </fieldset>
  );
}

/** A toggle item on the header's slate band: light lines and text, a faint hover, and celery for the
    one you picked, as for the tab you are on. */
function BandToggleItem({ className, ...props }: ComponentProps<typeof ToggleGroupItem>) {
  return (
    <ToggleGroupItem
      className={cn(
        "h-6 min-w-6 px-1.5 text-xs text-header-foreground hover:bg-header-hover hover:text-header-foreground data-[state=on]:bg-highlight data-[state=on]:text-highlight-foreground",
        className,
      )}
      {...props}
    />
  );
}
