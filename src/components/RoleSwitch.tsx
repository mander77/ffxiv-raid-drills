import { type ComponentProps, type MouseEvent, type ReactNode, useEffect, useState } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useTimeout } from "@/hooks/useTimeout";
import { cn } from "@/lib/utils";
import { isReadyRole, JOB_TYPES, partyOf, roleName } from "../lib/party";
import { useRoleStore } from "../stores/role";
import type { JobType } from "../types";

/** How long the "not yet available" tip stays after a tap. */
const SOON_MS = 2000;

export interface RoleSwitchProps {
  className?: string;
}

/** The role switch: one box named Role, set into its top border. Inside, the two parts that make
    your role (H1, as raid guides use the word): the job type (Tank, Healer, Melee or Ranged) and
    the light party (1 or 2), which wtfdig calls the group. A job type with no drills yet shows greyed out, and a tip says so when
    you point at it, move to it with Tab, or tap it. On a narrow screen the job types show as
    letters, so the box fits on one row beside the tab button. */
export function RoleSwitch({ className }: RoleSwitchProps) {
  // TS note: useRoleStore(s => s.role) reads one value from the store. The component draws again
  // only when that value changes.
  const role = useRoleStore((s) => s.role);
  const setRole = useRoleStore((s) => s.setRole);
  const me = partyOf(role);

  // The job type whose tip shows, if any.
  const [tip, setTip] = useState<JobType | null>(null);
  const later = useTimeout();

  // A tap has no hover, so a click keeps the tip for a while.
  function handleSoonClick(e: MouseEvent, jobType: JobType): void {
    // Keep the pick as it is: this job type is not ready.
    e.preventDefault();
    setTip(jobType);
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
      {/* One box for the whole role (owner's choice), with its name set into the top border, so it
          takes no width and the row stays about as tall as the tabs. A thin line parts the job
          type and the light party. */}
      <BandGroup label="Role">
        {/* A small gap between the buttons, so each one keeps its own rounded corners. */}
        <ToggleGroup
          type="single"
          size="sm"
          spacing={0.5}
          value={me.jobType}
          aria-label="Job Type"
          onValueChange={(v) => {
            // A click on the picked job type gives no value: keep it. Your light party stays.
            const jobType = JOB_TYPES.find((r) => r.jobType === v)?.jobType;
            if (!jobType) return;
            const next = roleName({ lp: me.lp, jobType });
            if (isReadyRole(next)) setRole(next);
          }}
        >
          {JOB_TYPES.map(({ jobType, short, ready }) => {
            const text = (
              <>
                <span className="max-md:hidden">{jobType}</span>
                <span className="md:hidden">{short}</span>
              </>
            );
            if (ready)
              return (
                <BandToggleItem key={jobType} value={jobType} aria-label={jobType}>
                  {text}
                </BandToggleItem>
              );
            return (
              <Tooltip key={jobType} open={tip === jobType} onOpenChange={(open) => setTip(open ? jobType : null)}>
                <TooltipTrigger asChild>
                  <BandToggleItem
                    value={jobType}
                    aria-label={jobType}
                    aria-disabled="true"
                    className="cursor-not-allowed opacity-60"
                    onClick={(e) => handleSoonClick(e, jobType)}
                  >
                    {text}
                  </BandToggleItem>
                </TooltipTrigger>
                <TooltipContent side="bottom">{jobType} drills: not yet available</TooltipContent>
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
            const next = roleName({ lp: v === "2" ? 2 : 1, jobType: me.jobType });
            if (isReadyRole(next)) setRole(next);
          }}
        >
          {([1, 2] as const).map((lp) => (
            <BandToggleItem key={lp} value={String(lp)} title={roleName({ lp, jobType: me.jobType })} className="min-w-7">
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
  children: ReactNode;
}

/** The box round the role switch on the header's band, with its name set into its top border (a
    fieldset and its legend, the standard labelled group). The name sits half on the line, so it
    can be a readable size and adds only half its height to the box. */
function BandGroup({ label, children }: BandGroupProps) {
  return (
    <fieldset className="rounded-md border border-header-foreground/40 px-1">
      <legend className="px-1 text-xs leading-none font-medium">{label}</legend>
      <div className="flex items-center">{children}</div>
    </fieldset>
  );
}

/** A toggle item on the header's slate band: light lines and text, a faint hover, and celery for the
    one you picked, as for the tab you are on. 28 px tall and, from a 360 px screen up, 32 px wide,
    so a thumb finds it on a phone; the box has no spare padding, so the header keeps its height.
    Below 360 px it stays narrower, so the box still fits beside the tab button. */
function BandToggleItem({ className, ...props }: ComponentProps<typeof ToggleGroupItem>) {
  return (
    <ToggleGroupItem
      className={cn(
        "h-7 min-w-6 px-1.5 text-xs text-header-foreground min-[360px]:min-w-8 hover:bg-header-hover hover:text-header-foreground data-[state=on]:bg-highlight data-[state=on]:text-highlight-foreground",
        className,
      )}
      {...props}
    />
  );
}
